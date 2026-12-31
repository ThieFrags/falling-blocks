// Вторая фаза боссов: коробка Гада, щупальце Спрута, окаменение Гранита, замыкание Вольта.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PETRIFY,
  ROOTS,
  SHORT_CIRCUIT,
  SURPRISE_BOX,
  TENTACLE,
  THEFT,
} from '../src/domain/config/modes/boss-phases';
import { NEXT_PIECES } from '../src/domain/config/shared/board-size';
import { COLORS, PIECE } from '../src/domain/config/shared/piece-shapes';
import type { BossKey, Cell } from '../src/domain/types';
import { keys } from '../src/domain/common/utils';
import { BOSSES } from '../src/domain/content/bosses';
import { listen } from '../src/domain/events/events';
import type { Listeners } from '../src/domain/events/events';
import { stage, storage } from '../src/domain/ports/ports';
import { boss, game, progress, run, settings, tools } from '../src/domain/state/state';
import { climbRules } from '../src/domain/rules/climb';
import { boxCorner, inPhase, isEnraged, isShorted } from '../src/domain/rules/boss';
import { canWrap, topOf } from '../src/domain/engine/board';
import { hooks } from '../src/domain/engine/hooks';
import { holdPiece, lockPiece, slamPiece, spawnPiece } from '../src/domain/engine/lock';
import { movePiece, rotate180, rotatePiece } from '../src/domain/engine/movement';
import { collides, createPiece } from '../src/domain/engine/pieces';
import { resolve } from '../src/domain/engine/resolve';
import { damageBoss, defeatBoss, enterBoss, healBoss, tickBoss } from '../src/domain/mechanics/bosses/boss';
import { startPrank, tickPranks } from '../src/domain/mechanics/field/pranks';
import { applyTool } from '../src/domain/mechanics/tools/tools';
import { field, O, putPiece, setField, startMatch } from './helpers';

const STEP = 50;
const { firstPauseMs, warningMs, holdMs, restMs, leaveMs } = TENTACLE;

// только фаза: без мусора и приёмов
function wait(ms: number) {
  for (let t = 0; t < ms; t += STEP) {
    Object.assign(boss, { junkLeft: 60000, tricksDue: 0 });
    tickBoss(STEP);
  }
}
function secondPhase(key: BossKey) {
  enterBoss(key, vi.fn());
  boss.hp = Math.floor(boss.maxHp / 2);
  wait(STEP);
}
const phaseCues = () =>
  vi
    .mocked(stage.play)
    .mock.calls.map(([cue]) => cue)
    .filter(cue => cue.kind === 'bossPhase');

beforeEach(() => {
  settings.bossLevel = 'normal';
  settings.questions.boss.isOn = false;
  startMatch('boss');
  progress.phases = [];
});

describe('начало второй фазы', () => {
  it('при 65% здоровья, один раз, и лечение её не отменяет', () => {
    enterBoss('octopus', vi.fn());
    boss.hp = Math.floor(boss.maxHp * 0.65) + 1;
    wait(1000);
    expect(boss.isSecondPhase).toBe(false);
    damageBoss(1);
    wait(STEP);
    expect(boss.isSecondPhase).toBe(true);
    healBoss(boss.maxHp);
    wait(1000);
    expect([boss.isSecondPhase, phaseCues().length]).toEqual([true, 1]);
  });

  it('на «Вершине» ярость сразу, вторая фаза при пересечении 65% здоровья', () => {
    startMatch('climb');
    run.rules = climbRules(10);
    enterBoss('king', vi.fn());
    expect(boss.maxHp).toBe(302);
    wait(STEP);
    expect(isEnraged()).toBe(true);
    expect(boss.isSecondPhase).toBe(false);
    damageBoss(120);
    wait(STEP);
    expect(boss.isSecondPhase).toBe(true);
  });

  it('объяснение только при первой встрече, и это запоминается', () => {
    secondPhase('octopus');
    secondPhase('octopus');
    secondPhase('golem');
    expect(phaseCues()).toEqual([
      { kind: 'bossPhase', boss: 'octopus', isNew: true },
      { kind: 'bossPhase', boss: 'octopus', isNew: false },
      { kind: 'bossPhase', boss: 'golem', isNew: true },
    ]);
    expect(storage.save).toHaveBeenLastCalledWith('boss-phases', '["octopus","golem"]');
  });

  it('предметов больше нет: летящий исчезает, новые не кидает', () => {
    enterBoss('octopus', vi.fn());
    boss.timer = 1;
    wait(STEP);
    expect(boss.items).toHaveLength(1);
    boss.hp = 100;
    wait(STEP);
    expect(boss.items).toEqual([]);
    wait(60000);
    expect(boss.items).toEqual([]);
  });

  it('у каждого босса своя: начинается и не ломает бой', () => {
    for (const key of keys(BOSSES)) {
      secondPhase(key);
      wait(5000);
      expect(inPhase(key), key).toBe(true);
    }
  });
});

describe('Спрут: щупальце', () => {
  beforeEach(() => {
    secondPhase('octopus');
    putPiece(O, 4, 0);
  });
  const grabAll = () => wait(firstPauseMs + warningMs);

  it('предупреждает, держит столбец 10 секунд и отпускает', () => {
    wait(firstPauseMs);
    const { col } = boss.grab!;
    expect(TENTACLE.columns).toContain(col);
    expect([boss.grab!.stage, collides([[1]], col, 5)]).toEqual(['warn', false]);
    wait(warningMs);
    expect([boss.grab!.stage, collides([[1]], col, 5)]).toEqual(['hold', true]);
    wait(holdMs);
    expect([boss.grab!.stage, collides([[1]], col, 5)]).toEqual(['leave', false]);
    wait(leaveMs);
    expect(boss.grab).toBe(null);
  });

  it('целится в самый низкий столбец у стены, но не в один и тот же подряд', () => {
    setField('.#########', '.#########', '##########'.replace(/#$/, '.'));
    wait(firstPauseMs);
    expect(boss.grab!.col).toBe(0);
    wait(warningMs + holdMs + leaveMs + restMs);
    expect(boss.grab!.col).not.toBe(0);
  });

  it('фигура не проходит в занятый столбец', () => {
    setField('.#########');
    grabAll();
    expect(boss.grab!.col).toBe(0);
    for (let n = 0; n < 10; n++) movePiece(-1);
    const left = Math.min(...game.piece.m.flatMap(r => r.map((v, i) => (v ? game.piece.x + i : 9))));
    expect(left).toBe(1);
  });

  it('фигуру не давит: ждёт, пока она уйдёт из столбца', () => {
    setField('.#########');
    putPiece(0, -1, 5); // палка лежит через столбцы у левой стены
    game.piece.x = 0;
    wait(firstPauseMs + warningMs + 2000);
    expect(boss.grab!.stage).toBe('warn');
    putPiece(O, 4, 0);
    wait(STEP);
    expect(boss.grab!.stage).toBe('hold');
  });

  it('20 урона: отпускает раньше; урон до захвата не в счёт', () => {
    wait(firstPauseMs);
    damageBoss(19);
    wait(warningMs);
    damageBoss(TENTACLE.releaseDamage - 1);
    expect(boss.grab!.stage).toBe('hold');
    damageBoss(1);
    expect(boss.grab!.stage).toBe('leave');
  });

  it('пока держит столбец, мусор ждёт; предупреждение и уход его не останавливают', () => {
    // сколько таймер мусора прошёл за один шаг
    const passed = () => {
      Object.assign(boss, { junkLeft: 60000, pieceMs: 0, pieceSeen: game.pieces });
      tickBoss(STEP);
      return 60000 - boss.junkLeft;
    };
    wait(firstPauseMs);
    expect(boss.grab!.stage).toBe('warn');
    expect(passed()).toBeGreaterThan(0);
    wait(warningMs);
    expect([boss.grab!.stage, passed(), boss.pieceMs]).toEqual(['hold', 0, 0]);
    damageBoss(TENTACLE.releaseDamage);
    expect(boss.grab!.stage).toBe('leave');
    expect(passed()).toBeGreaterThan(0);
  });

  it('новая фигура всегда выходит, а победа убирает щупальце', () => {
    grabAll();
    for (let n = 0; n < 14; n++) {
      spawnPiece();
      expect(collides(game.piece.m, game.piece.x, game.piece.y)).toBe(false);
    }
    defeatBoss();
    expect([boss.grab, boss.isSecondPhase]).toEqual([null, false]);
  });
});

describe('Гранит: окаменение', () => {
  beforeEach(() => secondPhase('golem'));
  const stones = () => game.queue.map(p => !!p.isStone);

  it('каменную видно в «Дальше», выходит каждая пятая', () => {
    expect(PETRIFY.every).toBeLessThanOrEqual(NEXT_PIECES + 1);
    expect(stones().filter(Boolean)).toHaveLength(1);
    const order: boolean[] = [];
    for (let n = 0; n < 15; n++) {
      spawnPiece();
      order.push(!!game.piece.isStone);
    }
    const at = order.flatMap((isStone, i) => (isStone ? [i] : []));
    expect(at).toEqual([3, 8, 13]);
  });

  it('ложится камнем и уходит только со второго ряда', () => {
    setField('####..####');
    putPiece(O, 4, 17, { isStone: true });
    const color = game.piece.c;
    while (!collides(game.piece.m, game.piece.x, game.piece.y + 1)) game.piece.y++;
    lockPiece();
    // верхняя половина квадрата осталась камнем, нижняя освободилась и стала обычной
    const colored = field()
      .flat()
      .filter((c): c is string => !!c);
    expect(colored.sort()).toEqual([color, color, 'pt' + color, 'pt' + color].sort());
  });

  it('камень не идёт в цветной взрыв и второй раз не каменеет', () => {
    const stone: Cell = 'pt' + COLORS[0];
    expect(canWrap(stone)).toBe(false);
    game.grid[19] = [...Array<Cell>(9).fill(stone), null];
    resolve();
    expect(game.grid[19].filter(c => c === stone)).toHaveLength(9);
  });

  it('после победы камней в очереди и в Hold не остаётся', () => {
    game.held = { t: O, mark: -1, el: null, isStone: true };
    defeatBoss();
    expect([stones().some(Boolean), game.held.isStone]).toEqual([false, false]);
  });

  it('Hold камень не снимает', () => {
    game.piece.isStone = true;
    holdPiece();
    expect(game.held!.isStone).toBe(true);
    game.canHold = true;
    holdPiece();
    expect(game.piece.isStone).toBe(true);
  });
});

describe('Вольт: короткое замыкание', () => {
  beforeEach(() => {
    secondPhase('robot');
    tools.charges = { tnt: 2 };
  });

  it('Hold отключается на 15 секунд', () => {
    holdPiece();
    const { held } = game;
    expect(isShorted('hold')).toBe(true);
    spawnPiece();
    holdPiece();
    expect(game.held).toBe(held);
    wait(SHORT_CIRCUIT.offMs);
    expect(isShorted('hold')).toBe(false);
    holdPiece();
    expect(game.held).not.toBe(held);
  });

  it('инструмент отключает только сам себя', () => {
    setField('.#########');
    applyTool('tnt');
    expect(game.piece.tnt).toBe(true);
    expect([isShorted('tnt'), isShorted('pick'), isShorted('hold')]).toEqual([true, false, false]);
    lockPiece();
    applyTool('tnt');
    expect(game.piece.tnt).toBeFalsy();
  });

  it('в первой фазе и у других боссов ничего не отключается', () => {
    enterBoss('robot', vi.fn());
    holdPiece();
    expect(boss.shorted).toEqual({});
  });
});

describe('Гад: коробка с сюрпризом', () => {
  const boxes = () => game.queue.map(p => !!p.isBoxed);
  beforeEach(() => secondPhase('clown'));

  it('едет каждая шестая, и метка приходит только с новой фигурой', () => {
    expect(SURPRISE_BOX.every).toBeGreaterThan(NEXT_PIECES);
    expect(boxes()).toEqual(Array(NEXT_PIECES).fill(false));
    spawnPiece();
    expect(boxes()).toEqual([false, false, false, false, true]);
    const order = [false];
    for (let n = 0; n < 17; n++) {
      spawnPiece();
      order.push(!!game.piece.isBoxed);
    }
    expect(order.flatMap((isBoxed, i) => (isBoxed ? [i] : []))).toEqual([5, 11, 17]);
  });

  it('открывается, когда пролетит треть поля', () => {
    putPiece(O, 4, SURPRISE_BOX.openAfterRows - 1, { isBoxed: true });
    wait(STEP);
    expect(game.piece.isBoxed).toBe(true);
    game.piece.y++;
    wait(STEP);
    expect(game.piece.isBoxed).toBe(false);
  });

  it('закрытую не повернуть; встала на блоки раньше: открывается, и её ещё можно повернуть', () => {
    setField(...Array<string>(15).fill('####.#####'));
    putPiece(PIECE.T, 3, 0, { isBoxed: true });
    rotatePiece(1);
    rotate180();
    expect(game.piece.s).toBe(0);
    while (!collides(game.piece.m, game.piece.x, game.piece.y + 1)) game.piece.y++;
    wait(STEP);
    expect([game.piece.isBoxed, game.piece.y < SURPRISE_BOX.openAfterRows]).toEqual([false, true]);
    rotatePiece(1);
    expect(game.piece.s).toBe(1);
  });

  it('место коробки не зависит от того, что внутри, и за стены она не выходит', () => {
    const corners = new Set<string>();
    for (let t = 0; t < COLORS.length; t++) {
      const piece = createPiece(t);
      corners.add(boxCorner(piece).join());
      for (let x = -2; x < 10; x++) {
        if (collides(piece.m, x, 5)) continue;
        const [left, top] = boxCorner({ ...piece, x, y: 5 }),
          cells = piece.m.flatMap((r, j) => r.flatMap((v, i) => (v ? [[x + i - left, 5 + j - top]] : [])));
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + SURPRISE_BOX.width).toBeLessThanOrEqual(10);
        for (const [dx, dy] of cells)
          expect(dx >= 0 && dx < SURPRISE_BOX.width && dy >= 0 && dy < SURPRISE_BOX.height).toBe(true);
      }
    }
    expect([...corners]).toEqual(['3,0']);
  });

  it('сброс закрытой раскрывает её, сообщение только в первый раз за бой', () => {
    const texts: string[] = [],
      opened: boolean[] = [];
    listen({
      bonus: (text: string) => void texts.push(text),
      boxOpened: ({ inHold }: { inHold: boolean }) => void opened.push(inHold),
    } as unknown as Listeners);
    for (let n = 0; n < 2; n++) {
      putPiece(O, 4 * n, 0, { isBoxed: true });
      slamPiece();
    }
    expect(opened).toEqual([false, false]);
    expect(texts.filter(t => t.startsWith('Сюрприз'))).toHaveLength(1);
  });

  it('Hold открывает: там лежит обычная фигура', () => {
    putPiece(PIECE.T, 3, 0, { isBoxed: true });
    holdPiece();
    expect(game.held!.t).toBe(PIECE.T);
    game.canHold = true;
    holdPiece();
    expect(game.piece.t).toBe(PIECE.T);
    expect(game.piece.isBoxed).toBeFalsy();
  });

  it('динамит возвращает коробку закрытой, и счёт шестых не сбивается', () => {
    spawnPiece(); // коробка пришла в конец очереди
    tools.charges = { tnt: 2 };
    putPiece(PIECE.T, 3, 0, { isBoxed: true });
    applyTool('tnt');
    expect(game.queue[0]).toMatchObject({ t: PIECE.T, isBoxed: true });
    lockPiece();
    expect(boxes()).toEqual([false, false, false, false, true]);
    expect(boss.boxIn).toBe(SURPRISE_BOX.every);
  });

  it('подмена и гигант закрытую коробку не трогают', () => {
    game.queue = [PIECE.T, PIECE.I, PIECE.I, PIECE.I, PIECE.S].map(t => createPiece(t));
    game.queue[0].isBoxed = game.queue[1].isBoxed = true;
    const [first, second, third] = game.queue;
    Object.assign(boss, { lastTrick: 'ball', tricksDue: 1, trickRest: 0 });
    tickBoss(STEP);
    expect(boss.swap?.piece).toBe(third);
    startPrank('giant');
    tickPranks(60000);
    expect(game.queue[0]).toBe(first);
    expect(game.queue[1]).toBe(second);
    expect(game.queue[2].prank).toBe('giant');
  });

  it('после победы коробок не остаётся', () => {
    spawnPiece();
    defeatBoss();
    expect(boxes()).not.toContain(true);
  });
});

describe('Баобабыч: корни', () => {
  const column = (x: number) =>
    field()
      .map(r => r[x])
      .filter(Boolean);
  const start = () => {
    secondPhase('tree');
    putPiece(O, 4, 0);
  };
  const firstCell = () => wait(ROOTS.firstPauseMs + ROOTS.warningMs + 2 * STEP);

  it('поднимает столбец на клетку каждые 8 секунд, но не выше предела', () => {
    start();
    setField('#.........', '##########'.replace(/#$/, '.'));
    firstCell();
    expect(column(0)).toEqual(['junk', 'junk', 'root']);
    wait(ROOTS.growMs);
    expect(column(0)).toEqual(['junk', 'junk', 'root', 'root']);
    wait(ROOTS.growMs * 12);
    expect(column(0).filter(c => c === 'root')).toHaveLength(ROOTS.maxCells);
  });

  it('лезет там, где столбец выше: колодец у стены не засыпает', () => {
    start();
    setField('.........#', '.#########');
    firstCell();
    expect(boss.root!.col).toBe(9);
    expect(column(0)).toEqual([]);
  });

  it('собран ряд через корень: он засох, столбец опустился, новый у другой стены', () => {
    start();
    setField('#.........', '#........#', '#........#');
    firstCell();
    expect(boss.root!.col).toBe(0);
    wait(ROOTS.growMs);
    game.grid[19] = game.grid[19].map(c => c ?? 'junk');
    resolve();
    wait(STEP);
    expect(boss.root).toBeNull();
    expect(field().flat()).not.toContain('root');
    expect(column(0)).toHaveLength(3); // собранный ряд был из корня, сам столбец цел
    setField('#........#');
    wait(ROOTS.restMs + STEP);
    expect(boss.root!.col).toBe(9);
  });

  it('у самого верха столбец не толкает', () => {
    start();
    setField(...Array<string>(20 - ROOTS.freeRows).fill('#.........'));
    firstCell();
    wait(ROOTS.growMs * 3);
    expect(column(0)).not.toContain('root');
    expect(topOf(0)).toBe(ROOTS.freeRows);
  });

  it('фигуру у стены не давит и после победы корня на поле нет', () => {
    start();
    setField('#.........', '#.........');
    putPiece(O, 0, 16);
    game.piece.x = 0;
    firstCell();
    expect(collides(game.piece.m, game.piece.x, game.piece.y)).toBe(false);
    defeatBoss();
    expect(field().flat()).not.toContain('root');
    expect(boss.root).toBeNull();
  });
});

describe('Бабиздюля: воровка', () => {
  const held = (extra: object = {}) => ({ t: 2, mark: 1, el: null, ...extra });
  beforeEach(() => {
    secondPhase('monkey');
    putPiece(O, 4, 0);
  });
  const stealNow = () => wait(THEFT.firstPauseMs + THEFT.warningMs + 2 * STEP);

  it('предупреждает, потом уносит фигуру и закрывает Hold', () => {
    const mine = (game.held = held());
    wait(THEFT.firstPauseMs + STEP);
    expect([boss.theft!.stage, game.held]).toEqual(['warn', mine]);
    wait(THEFT.warningMs + STEP);
    expect([boss.theft!.stage, boss.theft!.piece, game.held]).toEqual(['away', mine, null]);
    holdPiece();
    expect([game.held, game.piece.t]).toEqual([null, O]);
  });

  it('за время предупреждения можно подсунуть другую', () => {
    game.held = held();
    wait(THEFT.firstPauseMs + STEP);
    holdPiece();
    wait(THEFT.warningMs + STEP);
    expect([boss.theft!.piece!.t, game.piece.t]).toEqual([O, 2]);
  });

  it('два ряда возвращают фигуру со всеми метками, ряды до кражи не в счёт', () => {
    const mine = (game.held = held({ isStone: true }));
    wait(THEFT.firstPauseMs + STEP);
    hooks.rowsCleared(4, 0, 1);
    wait(THEFT.warningMs + STEP);
    hooks.rowsCleared(1, 0, 1);
    expect(game.held).toBeNull();
    hooks.rowsCleared(1, 0, 1);
    expect([game.held, boss.theft]).toEqual([mine, null]);
    wait(THEFT.restMs - 2 * STEP);
    expect(boss.theft).toBeNull();
    wait(3 * STEP);
    expect(boss.theft!.stage).toBe('warn');
  });

  it('без рядов возвращает сама через 30 секунд', () => {
    const mine = (game.held = held());
    stealNow();
    wait(THEFT.maxMs);
    expect([game.held, boss.theft]).toEqual([mine, null]);
  });

  it('из пустого и закрытого Hold не крадёт', () => {
    stealNow();
    expect(boss.theft).toBeNull();
    game.held = held();
    boss.curses.lock = 60000;
    wait(3000);
    expect(boss.theft).toBeNull();
    delete boss.curses.lock;
    run.active = true;
    run.curse = 'hold';
    wait(3000);
    expect(boss.theft).toBeNull();
    Object.assign(run, { active: false, curse: null });
    wait(STEP);
    expect(boss.theft!.stage).toBe('warn');
  });

  it('после победы фигура снова в Hold, в новую партию не переходит', () => {
    const mine = (game.held = held());
    stealNow();
    defeatBoss();
    expect([game.held, boss.theft]).toEqual([mine, null]);
    secondPhase('monkey');
    game.held = held();
    stealNow();
    expect(boss.theft!.stage).toBe('away');
    startMatch('boss');
    expect([game.held, boss.theft]).toEqual([null, null]);
  });
});
