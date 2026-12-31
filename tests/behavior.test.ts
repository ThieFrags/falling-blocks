// Поведение из docs/BEHAVIOR.md. Тест упал: игра стала вести себя иначе.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BossItem, DifficultyKey } from '../src/domain/types';
import { setRandomSource } from '../src/domain/common/random';
import { DIFFICULTY_KEYS } from '../src/domain/config/shared/difficulty-levels';
import { LANDING_MOVES } from '../src/domain/config/shared/piece-speed';
import { BOSS_THROW, PARRY } from '../src/domain/config/modes/boss-fight';
import { FURY } from '../src/domain/config/modes/rogue-fury';
import { TRIVIA } from '../src/domain/config/modes/rogue-rooms';
import { SHOP_DOOR } from '../src/domain/config/modes/rogue-shop-prices';
import { stage, storage } from '../src/domain/ports/ports';
import { boss, climb, game, landing, prank, quiz, run, settings, tools } from '../src/domain/state/state';
import { isBossFight } from '../src/domain/rules/boss';
import { chosenTopic } from '../src/domain/rules/mode';
import { holdPiece, lockPiece, spawnPiece, stepDown, tickLanding } from '../src/domain/engine/lock';
import { movePiece } from '../src/domain/engine/movement';
import { performAction } from '../src/domain/mechanics/match/actions';
import { answerWrong } from '../src/domain/mechanics/questions/answers';
import { damageBoss, enterBoss, moveItem, throwItem } from '../src/domain/mechanics/bosses/boss';
import { earnShards, winClimb } from '../src/domain/mechanics/run/climb';
import { secondDoor } from '../src/domain/mechanics/run/doors';
import { startRoom } from '../src/domain/mechanics/run/rooms';
import { stockTotal } from '../src/domain/mechanics/tools/stock';
import { furyBlasts, furyLength, gainFury, startFury, tickFury } from '../src/domain/mechanics/tools/fury';
import { gameOver } from '../src/domain/mechanics/match/match';
import { loadMode } from '../src/domain/mechanics/match/modes';
import { giantPiece } from '../src/domain/mechanics/field/pranks';
import { openQuiz } from '../src/domain/mechanics/questions/quiz';
import { answerTrivia, openTrivia } from '../src/domain/mechanics/run/trivia';
import { finishRunBoss } from '../src/domain/mechanics/run/run-boss';
import { I, O, T, field, filledCells, piece, putPiece, setField, startMatch } from './helpers';

beforeEach(() => startMatch());

describe('фиксация', () => {
  // фигура лежит на дне, её двигают туда-сюда, пока время не выйдет
  function wiggle(times: number) {
    for (let i = 0; i < times; i++) {
      tickLanding(400);
      movePiece(i % 2 ? 1 : -1);
    }
  }

  it('движение обновляет время, но не больше 15 раз', () => {
    putPiece(O, 4, 18);
    const first = piece();
    wiggle(LANDING_MOVES);
    expect(piece()).toBe(first);
    expect(landing).toMatchObject({ time: 0, moves: 15 });
    wiggle(1);
    expect(landing.time).toBe(400); // шестнадцатый сдвиг времени уже не даёт
    tickLanding(100);
    expect(piece()).not.toBe(first);
  });

  it('ниже на ряд счёт начинается заново', () => {
    setField('....##....');
    putPiece(O, 4, 17);
    wiggle(5); // последний сдвиг оставляет фигуру над выступом
    expect(landing.moves).toBe(5);
    Object.assign(piece(), { x: 0, y: 18 });
    tickLanding(1);
    expect(landing).toMatchObject({ moves: 0, depth: 18 });
  });

  it('↓ не закрепляет, пробел закрепляет сразу', () => {
    putPiece(O, 4, 18);
    const first = piece();
    performAction('down');
    expect(piece()).toBe(first);
    performAction('drop');
    expect(piece()).not.toBe(first);
    expect(field()[19].slice(4, 6)).toEqual([first.c, first.c]);
  });

  it('в ритме на опоре закрепляет шаг', () => {
    startMatch('rhythm');
    putPiece(O, 4, 17);
    const first = piece();
    expect(stepDown()).toBe(true);
    expect(piece()).toBe(first);
    expect(stepDown()).toBe(false);
    expect(piece()).not.toBe(first);
  });
});

describe('конец партии', () => {
  const tower = () => setField(...Array<string>(19).fill('...####...'));

  it('башня до края заканчивает игру', () => {
    tower();
    putPiece(O, 4, -1);
    lockPiece();
    expect(game.state).toBe('over');
  });

  it('в рогалике сначала тратится сердце, а верх поля сгорает', () => {
    startMatch('rogue');
    Object.assign(run, { lives: 2 });
    tower();
    putPiece(O, 4, -1);
    lockPiece();
    expect(game.state).toBe('play');
    expect(run.lives).toBe(1);
    expect(field().slice(0, 12).flat().some(Boolean)).toBe(false);
    expect(field()[19].some(Boolean)).toBe(true);
    expect(piece().y).toBeLessThanOrEqual(0); // вышла новая фигура
  });

  it('на последнем сердце забег кончается', () => {
    startMatch('rogue');
    Object.assign(run, { lives: 1 });
    gameOver();
    expect(game.state).toBe('over');
  });
});

describe('после победы над боссом', () => {
  const beat = () => damageBoss(boss.hp);

  it('пока босс падает, проигрыша нет, а со следующим боссом снова есть', () => {
    startMatch('boss');
    beat();
    expect(boss.dying).toBe(true);
    gameOver();
    expect(game.state).toBe('play');
    const [cue, afterShow] = vi.mocked(stage.play).mock.lastCall!;
    expect(cue.kind).toBe('bossDeath');
    afterShow!();
    expect(boss).toMatchObject({ dying: false, round: 1 });
    gameOver();
    expect(game.state).toBe('over');
  });

  it('в другом режиме проигрыш засчитывается', () => {
    startMatch('boss');
    beat();
    startMatch('classic');
    expect(isBossFight()).toBe(false);
    gameOver();
    expect(game.state).toBe('over');
  });
});

describe('отбивание', () => {
  beforeEach(() => startMatch('boss'));

  // фигура O стоит в столбцах 4 и 5, её середина 4,5
  function parry(bossAt: number, col: number, y = 10) {
    putPiece(O, 4, y);
    Object.assign(boss, { x: bossAt });
    const item: BossItem = {
      kind: 'coconut',
      wide: 1,
      col,
      y,
      phase: 'fall',
      t: 0,
      turn: 0,
      from: 0,
      caught: false,
      hits: false,
    };
    Object.assign(boss, { items: [item] });
    moveItem(item, 0);
    return item;
  }

  it.each([
    ['слева', -1, 3, true],
    ['слева', -1, 4, false],
    ['слева', -1, 6, false],
    ['по центру', 0, 3, true],
    ['по центру', 0, 4, true],
    ['по центру', 0, 6, true],
    ['справа', 1, 3, false],
    ['справа', 1, 4, false],
    ['справа', 1, 6, true],
  ])('босс %s (%i), предмет в столбце %i: в босса %s', (_, bossAt, col, hits) => {
    const item = parry(bossAt, col);
    expect(item).toMatchObject({ phase: 'back', hits });
    // «мимо» спасает поле, но урона не даёт
    const before = boss.hp;
    moveItem(item, BOSS_THROW.returnMs);
    expect(boss.items).toEqual([]);
    expect(filledCells()).toBe(0);
    expect(boss.hp < before).toBe(hits);
  });

  it('выше третьего ряда предмет пролетает сквозь фигуру', () => {
    expect(parry(0, 4, PARRY.firstRow - 1).phase).toBe('fall');
    expect(parry(0, 4, PARRY.firstRow).phase).toBe('back');
  });

  it('предметы летят по всей ширине поля', () => {
    const columns = new Set<number>();
    for (let i = 0; i < 300; i++) {
      Object.assign(boss, { items: [] });
      throwItem();
      const [item] = boss.items as { col: number; wide: number }[];
      expect(item.col + item.wide).toBeLessThanOrEqual(10);
      for (let x = 0; x < item.wide; x++) columns.add(item.col + x);
    }
    expect(columns.size).toBe(10);
  });
});

describe('вопросы', () => {
  beforeEach(() => {
    startMatch('quiz');
    putPiece(T, 3, 5);
    Object.assign(quiz, { locked: true });
    Object.assign(tools, { stock: { S: 0, I: 0, Y: 3 } });
  });

  it.each(['rot', 'ccw', 'half', 'drop', 'down', 'hold', 'tnt'] as const)(
    'замок не обойти действием %s',
    action => {
      const before = JSON.stringify(piece());
      performAction(action);
      expect(game.state).toBe('quiz');
      expect(quiz.pending).toBe(action);
      expect(JSON.stringify(piece())).toBe(before);
    },
  );

  it('двигать фигуру с замком можно', () => {
    performAction('left');
    expect(game.state).toBe('play');
    expect(piece().x).toBe(2);
  });

  it('квадрат и первые три фигуры без замка', () => {
    setRandomSource(() => 0); // замок выпадал бы всегда
    Object.assign(game, { pieces: 0 });
    for (let n = 1; n <= 40; n++) {
      Object.assign(game, { grid: Array.from({ length: 20 }, () => Array(10).fill(null)) });
      spawnPiece();
      expect(quiz.locked).toBe(n > 3 && piece().t !== O);
    }
  });

  it('ошибка роняет фигуру как есть и сбрасывает серию', () => {
    const { c } = piece();
    Object.assign(quiz, { streak: 3 });
    openQuiz('rot');
    answerWrong();
    expect(game.state).toBe('play');
    expect(quiz.streak).toBe(0);
    expect(field()[19].slice(3, 6)).toEqual([c, c, c]);
    expect(field()[18][4]).toBe(c);
  });

  it('фигура, упавшая во время вопроса, закрывает его', () => {
    openQuiz('rot');
    lockPiece();
    expect(game.state).toBe('play');
  });
});

describe('режим, тема и сложность', () => {
  beforeEach(() => startMatch('classic')); // незнакомый пак оставляет режим, который был
  const open = (saved: Record<string, string>) => {
    vi.mocked(storage.load).mockImplementation(key => saved[key] ?? null);
    loadMode();
    return [game.mode, chosenTopic()];
  };
  afterEach(() => {
    vi.mocked(storage.load).mockReturnValue(null);
    settings.quizLevel = 'normal';
    settings.questions = structuredClone(DEFAULT_QUESTIONS);
  });
  const DEFAULT_QUESTIONS = structuredClone(settings.questions);

  it.each([
    ['classic', 'classic', null],
    ['nature46', 'quiz', 'nature'],
    ['nature7', 'quiz', 'nature'],
    ['craft', 'quiz', 'craft'],
    ['rhythm', 'rhythm', null],
    ['rhythmq', 'rhythm', 'nature'],
    ['boss', 'boss', 'nature'],
    ['climb', 'climb', null],
    ['чего-то нет', 'classic', null],
  ])('старый пак %s открывается как режим %s', (pack, mode, topic) => {
    expect(open({ pack })).toEqual([mode, topic]);
  });

  it('новый выбор важнее старого пака', () => {
    expect(open({ pack: 'hard', mode: 'quiz', 'quiz-topic': 'random' })).toEqual(['quiz', 'random']);
    expect(open({ pack: 'rhythmq', mode: 'rhythm', 'rhythm-quiz': 'none' })).toEqual(['rhythm', null]);
    expect(open({ mode: 'boss', 'boss-quiz': 'none' })).toEqual(['boss', null]);
  });

  it('две прежние «Природы» в сохранениях становятся одной', () => {
    expect(open({ mode: 'quiz', 'quiz-topic': 'nature7' })).toEqual(['quiz', 'nature']);
    expect(open({ mode: 'boss', 'boss-quiz': 'nature46' })).toEqual(['boss', 'nature']);
  });

  it('без вопросов у партии нет темы и замков', () => {
    settings.questions.boss.isOn = false;
    startMatch('boss');
    expect([game.topic, quiz.enabled]).toEqual([null, false]);
    startMatch('quiz');
    expect([game.topic, quiz.enabled]).toEqual(['nature', true]);
  });

  it('сложность «Вопросов» меняет стартовую скорость, но не трогает другие режимы', () => {
    settings.quizLevel = 'nightmare';
    startMatch('quiz');
    expect(game.level).toBe(5);
    startMatch('classic');
    expect(game.level).toBe(1);
  });

  it('вопросы не повторяются и в новой партии на ту же тему', () => {
    startMatch('quiz');
    openQuiz('rot');
    const left = quiz.deck.length;
    startMatch('quiz');
    expect(quiz.deck).toHaveLength(left);
    settings.questions.quiz.topic = 'hard';
    startMatch('quiz');
    expect(quiz.deck).toHaveLength(0);
  });
});

describe('рогалик', () => {
  beforeEach(() => startMatch('rogue'));

  it('поле очищается только после босса', () => {
    setField('####......');
    Object.assign(boss, { key: run.bosses[0] });
    finishRunBoss();
    expect(filledCells()).toBe(0);
    expect(run.trophies).toEqual([run.bosses[0]]);
  });

  it('«Кошмар» и «Подъём» берут меньше рядов, и плашка пишет столько же', () => {
    const play = vi.mocked(stage.play);
    const goalOf = () => {
      startRoom('rows');
      return [run.goal?.need, play.mock.lastCall?.[0]];
    };
    expect(goalOf()).toEqual([8, expect.objectContaining({ text: expect.stringContaining('8 рядов') })]);
    run.level = 'nightmare';
    expect(goalOf()).toEqual([6, expect.objectContaining({ text: expect.stringContaining('6 рядов') })]);
    startMatch('climb');
    expect(goalOf()).toEqual([6, expect.objectContaining({ text: expect.stringContaining('6 рядов') })]);
  });

  it('здоровье босса в забеге и в битве умножается на своё', () => {
    const health = (level: DifficultyKey) => {
      Object.assign(run, { level, floor: 6 });
      enterBoss('king', vi.fn());
      return boss.maxHp;
    };
    expect(DIFFICULTY_KEYS.map(health)).toEqual([762, 952, 1428, 1058]);

    startMatch('boss');
    const inBattle = (bossLevel: DifficultyKey) => {
      Object.assign(settings, { bossLevel });
      enterBoss('king', vi.fn());
      return boss.maxHp;
    };
    expect(DIFFICULTY_KEYS.map(inBattle)).toEqual([352, 440, 772, 1030]);
    boss.mode = 'king';
    expect(DIFFICULTY_KEYS.map(inBattle)).toEqual([493, 616, 1081, 1441]);
    Object.assign(settings, { bossLevel: 'normal' });
  });

  it('лавка обязательно приходит после двух этажей без неё', () => {
    setRandomSource(() => 0.99);
    Object.assign(run, { shopDry: 0 });
    const doors = Array.from({ length: SHOP_DOOR.maxFloorsWithout + 1 }, () => secondDoor('rows'));
    expect(doors.slice(0, -1)).not.toContain('shop');
    expect(doors.at(-1)).toBe('shop');
  });

  it('ярость: 3 взрыва за 5 секунд, с реликвией 4 за 7, и копится вполсилы', () => {
    expect([furyBlasts(), furyLength()]).toEqual([3, 5000]);
    gainFury(10);
    expect(run.fury).toBe(10 * FURY.gain);
    Object.assign(run, { relics: ['berserk'] });
    expect([furyBlasts(), furyLength()]).toEqual([4, 7000]);
  });

  describe('ярость в деле', () => {
    const drop = (extra: object = {}) => {
      setField('#.........');
      putPiece(O, 5, 18, extra);
      lockPiece();
    };
    beforeEach(() => {
      startMatch('rogue');
      Object.assign(run, { fury: FURY.full });
      Object.assign(game, { state: 'play' });
      startFury();
    });

    it('после третьего взрыва кончается сразу, четвёртая фигура ложится как обычно', () => {
      const left = [1, 2, 3].map(() => {
        drop();
        expect(filledCells()).toBe(1); // от фигуры ничего не осталось
        return run.furyBlasts;
      });
      expect([left, run.furyLeft, run.fury]).toEqual([[2, 1, 0], 0, 0]);
      drop();
      expect(filledCells()).toBe(5);
    });

    it('время вышло: оставшиеся взрывы сгорают', () => {
      drop();
      tickFury(4999);
      expect(run.furyBlasts).toBe(2);
      tickFury(1);
      expect([run.furyLeft, run.furyBlasts, run.fury]).toEqual([0, 0, 0]);
      drop();
      expect(filledCells()).toBe(5);
    });

    it('гигант сначала ложится: не взрывается, заряд не тратит, награда одна', () => {
      const giant = giantPiece(piece());
      setField('#.........');
      Object.assign(game, { piece: { ...giant, x: 4, y: 20 - giant.m.length } });
      const before = stockTotal() + tools.change;
      lockPiece();
      expect(filledCells()).toBe(17);
      expect(run.furyBlasts).toBe(3);
      expect(stockTotal() + tools.change - before).toBeCloseTo(6 / 7);
      // следующая фигура уже может его разбить
      putPiece(O, 5, 20 - giant.m.length - 2);
      lockPiece();
      expect(filledCells()).toBeLessThan(17);
      expect(run.furyBlasts).toBe(2);
    });
  });

  it('гигант: 16 клеток, не убирается в Hold, доход забега меньше', () => {
    startMatch('rogue');
    const giant = giantPiece(piece());
    expect(giant.m.flat().filter(Boolean)).toHaveLength(16);
    Object.assign(game, { piece: { ...giant, y: 10 }, held: null, canHold: true });
    holdPiece();
    expect(game.held).toBe(null);
    lockPiece();
    expect(stockTotal() + tools.change).toBeCloseTo(6 / 7);
  });

  it('гигант, который не влез, становится обычной фигурой', () => {
    setField(...Array<string>(18).fill('####..####'));
    Object.assign(game, { queue: [giantPiece(piece()), ...game.queue] });
    spawnPiece();
    expect(piece().prank).toBeUndefined();
    expect(piece().m.flat().filter(Boolean)).toHaveLength(4);
  });

  it('желе проваливается сквозь блоки в самые глубокие пустоты', () => {
    setField('###.......', '..........', '..........');
    putPiece(I, 0, 15, { prank: 'jelly' }); // лежит на ряду 17, под ним пусто
    lockPiece();
    expect(
      field()[19]
        .map(c => !!c)
        .slice(0, 4),
    ).toEqual([true, true, true, true]);
    expect(field()[16].some(Boolean)).toBe(false);
  });

  it('пакость отмеряется фигурами', () => {
    Object.assign(prank, { kind: 'jelly', left: 1 });
    spawnPiece();
    expect(piece().prank).toBe('jelly');
    spawnPiece();
    expect(piece().prank).toBeUndefined();
  });
});

describe('викторина', () => {
  const lastBanner = () =>
    vi
      .mocked(stage.play)
      .mock.calls.filter(([cue]) => cue.kind === 'banner')
      .at(-1)!;
  const bannerText = () => (lastBanner()[0] as { text: string }).text;

  function playTrivia(wrong: number) {
    startMatch('rogue');
    run.level = level;
    openTrivia();
    lastBanner()[1]!();
    const promise = bannerText();
    for (let i = 0; i < TRIVIA.questions; i++) answerTrivia(i >= wrong);
    const summary = bannerText();
    game.grid = game.grid.map(r => r.map(() => null));
    lastBanner()[1]!();
    return { promise, summary, raised: field().filter(r => r.includes('junk')).length };
  }

  let level: DifficultyKey = 'normal';
  for (const key of DIFFICULTY_KEYS)
    it(`обещает и поднимает одинаковый мусор: ${key}`, () => {
      level = key;
      const one = playTrivia(1);
      expect(one.promise).toContain(`первая ошибка: ${one.raised} мусорн`);
      expect(one.summary).toContain(`снизу ${one.raised} мусорн`);
      const all = playTrivia(3);
      expect(all.summary).toContain(`снизу ${all.raised} мусорн`);
      expect(all.raised).toBe(one.raised + 2);
    });

  it('без ошибок обещает столько карточек, сколько будет', () => {
    level = 'normal';
    const { summary, raised } = playTrivia(0);
    expect(raised).toBe(0);
    expect(summary).toContain('карточек: 4');
  });
});

describe('«Подъём»', () => {
  beforeEach(() => {
    Object.assign(climb, { shards: 0, open: 1, step: 1, best: 0, levels: {} });
    startMatch('climb');
  });

  it('осколки получает сразу, и проигрыш их не отнимает', () => {
    earnShards('room');
    const earned = climb.shards;
    expect(earned).toBeGreaterThan(0);
    Object.assign(run, { lives: 1 });
    gameOver();
    expect(game.state).toBe('over');
    expect(climb.shards).toBe(earned);
  });

  it('каждая ступень даёт ещё 15% осколков', () => {
    earnShards('boss', 95);
    expect(run.shards).toBe(100); // за босса 5 и ещё 95
    Object.assign(run, { shards: 0, step: 3 });
    earnShards('boss', 95);
    expect(run.shards).toBe(130);
  });

  it('победа открывает следующую ступень, но не дальше последней', () => {
    winClimb();
    expect(climb).toMatchObject({ open: 2, best: 1 });
    Object.assign(run, { step: 10 });
    winClimb();
    expect(climb).toMatchObject({ open: 10, best: 10 });
  });
});
