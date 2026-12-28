/** рогалик: этажи, комнаты, викторина, двери, жизни */
import type {
  BlueprintId,
  ChoiceOption,
  FloorCurse,
  RelicId,
  RewardKind,
  RoomType,
  UpgradeId,
} from '../types';
import { PACKS } from '../data/packs';
import { game, run, climb, audio, quiz, boss } from '../core/state';
import { DIFFICULTIES, DIFFICULTY_KEYS } from '../config/difficulty';
import { climbRules, workshop, packForClimb, earnShards, winClimb } from './climb';
import { resetFury, tickFury } from './fury';
import { resetCat, tickCat } from './cat';
import { renderRunPanel, showRunResult } from '../ui/run-panel';
import { dice, randomInt, shuffle } from '../core/random';
import { resources, keys } from '../core/utils';
import { BOSS_ORDER, BOSSES } from '../data/bosses';
import {
  RUN_FLOORS,
  RUN_TRACKS,
  FLOOR_CURSES,
  RUN_SPEED,
  ROOMS,
  UPGRADES,
  RELICS,
  DOOR_REWARDS,
  BLUEPRINTS,
  RELIC_LIMIT,
  TROPHIES,
} from '../data/cards';
import { applyTheme } from '../ui/theme';
import { difficulty, describeRun, describeSpeed, setSpeedBase } from './difficulty';
import { openChoice, hideChoice } from '../ui/choice-screen';
import { bannerShow } from '../fx/show-run';
import { cellsWhere, spawnPiece, junkRow } from '../engine/board';
import { perk, hasRelic, hasTrophy, umbrellaBlocks } from './perks';
import { gainResources } from './tools';
import { createPiece, collides, unstick } from '../engine/pieces';
import { gameOver, saveRecord } from '../engine/game';
import { drawGame } from '../render/board';
import { achieve, isUnlocked } from './achievements';
import { winSound } from '../audio/boss-tracks';
import { nextQuestion, showQuizMistake } from './quiz';
import { markWrongChoices, showQuizPanel, hideQuizPanel } from '../ui/quiz-panel';
import { showBonus } from '../ui/messages';
import { SHOP_PITY, SHOP_CHANCE } from '../data/shop';
import { openShop, stockTotal } from './shop';
import { renderInventory } from '../ui/hotbar';
import { enterBoss, leaveBoss } from './boss';
import { renderBossPanel } from '../ui/boss-panel';
import { cellsFx } from '../fx/particles';
import { flashScreen, shakeScreen } from '../fx/shows';
import { bigBoom, doomSound, thud, blast } from '../audio/effects';
import { save, loadNumber } from '../core/storage';

// Рогалик: 6 этажей. На каждом: комната → карточка → викторина → дверь → комната → награда → босс.
// Поле переносится из комнаты в комнату, очищается только после босса.
export function resetRun() {
  const active = !!PACKS[game.pack].rogue;
  Object.assign(run, {
    active,
    floor: 1,
    room: 0,
    phase: 'start',
    level: 'normal',
    lives: DIFFICULTIES.normal.run.lives,
    cards: {},
    blueprints: [],
    relics: [],
    trophies: [],
    crafted: 0,
    made: 0,
    curse: null,
    goal: null,
    trivia: null,
    lucky: false,
    umbrellaUsed: false,
    shelf: [],
    shopDry: 0,
    heartsBought: 0,
    climb: !!PACKS[game.pack].climb,
    step: climb.step,
    rules: PACKS[game.pack].climb ? climbRules(climb.step) : null,
    shards: 0,
    freeRolls: 0,
    breathUsed: false,
    history: [],
    acornAt: undefined,
    startedAt: performance.now(),
    risingLeft: 15000,
  });
  resetFury();
  resetCat();
  if (!active) {
    renderRunPanel();
    return;
  }
  // пять случайных боссов по возрастанию силы, последний всегда Король
  const others = shuffle(BOSS_ORDER.slice(0, -1)).slice(0, RUN_FLOORS - 1);
  run.bosses = [...BOSS_ORDER.filter(k => others.includes(k)), BOSS_ORDER[BOSS_ORDER.length - 1]];
  run.linesAt = 0;
  setFloorLook();
}

export function setFloorLook() {
  const theme = BOSSES[run.bosses[run.floor - 1]].theme;
  applyTheme(theme);
  audio.track = RUN_TRACKS[theme] ?? 'retro';
  run.freeRolls = workshop('deck');
  if (difficulty().cursed) run.curse = shuffle(keys(FLOOR_CURSES))[0];
  audio.step = 0;
  renderRunPanel();
}

// вызывается после создания партии: первая карточка даётся сразу
export function beginRun() {
  const enter = () => offerCards('С чего начнём?', () => startRoom(pickRoomType(), 'card'));
  if (run.climb) {
    run.lives = difficulty().run.lives;
    packForClimb(enter);
    return;
  }
  openChoice({
    title: 'Насколько сложно?',
    text: `${RUN_FLOORS} этажей, на каждом босс. Поле переносится из комнаты в комнату`,
    options: DIFFICULTY_KEYS.map(key => {
      const d = DIFFICULTIES[key];
      return {
        icon: d.icon,
        name: d.name,
        kind: 'сложность',
        text: describeRun(d),
        note: describeSpeed(d),
        rare: key === 'nightmare',
        pick() {
          run.level = key;
          run.lives = d.run.lives;
          enter();
        },
      };
    }),
  });
}

export const pickRoomType = (except: (RoomType | null)[] = []) => {
  const all: RoomType[] = [
    'rows',
    'dig',
    'survive',
    'combo',
    ...(run.floor > 1 ? (['living'] as const) : []),
  ];
  const kinds = all.filter(k => !except.includes(k));
  return kinds[randomInt(0, kinds.length - 1)];
};

// ---------- комната ----------
export function startRoom(type: RoomType, reward: RewardKind) {
  Object.assign(run, {
    phase: 'room',
    type,
    reward,
    linesAt: game.lines,
    smashed: 0,
    umbrellaUsed: false,
    siege: 6000,
  });
  const rows = (type === 'living' ? 3 : 5) + run.floor;
  run.goal =
    type === 'survive'
      ? { label: 'Держись', left: 50000, need: 50000 }
      : type === 'dig'
        ? { label: 'Мусор', need: 0 }
        : type === 'combo'
          ? { label: 'Особые ходы', need: 3 + (run.floor >> 2), done: 0 }
          : { label: 'Ряды', need: rows };
  setSpeedBase(RUN_SPEED[run.floor - 1]);
  bannerShow(ROOMS[type].name.toUpperCase(), ROOMS[type].text(run.floor), () => {
    if (type === 'dig')
      raiseGarbage(
        Math.max(1, Math.min(4 + Math.round(run.floor * 0.7) + difficulty().run.garbage, topRow() - 6)),
      );
    if (type === 'dig') run.goal!.need = cellsWhere(c => c === 'junk').length;
    if (perk('broom')) burnBottomRows(perk('broom'));
    if (perk('toolbox')) gainResources(perk('toolbox') * 3);
    recallPiece();
    resumeRun();
  });
}

// фигура начинает с верха, чтобы пауза между комнатами не сбивала
export function recallPiece() {
  if (game.piece?.tnt) return;
  const { t, mark, el: element } = game.piece;
  game.piece = createPiece(t, mark, element);
  if (collides(game.piece.m, game.piece.x, game.piece.y)) gameOver();
}

export function resumeRun() {
  if (game.state === 'over') return;
  game.state = 'play';
  game.fallTime = 0;
  hideChoice();
  renderRunPanel();
  drawGame();
}

// 0…1, насколько выполнена цель
export function goalProgress() {
  const g = run.goal;
  if (!g) return 0;
  if (run.type === 'survive') return 1 - (g.left ?? 0) / g.need;
  if (run.type === 'dig') return g.need ? 1 - cellsWhere(c => c === 'junk').length / g.need : 1;
  if (run.type === 'combo') return (g.done ?? 0) / g.need;
  return goalRows() / g.need;
}

// клетки, разбитые взрывами, тоже идут в зачёт: каждые 10 как один ряд
export const goalRows = () => game.lines - run.linesAt + Math.floor(run.smashed / 10);

export function noteSmash(cells: number) {
  run.smashed += cells;
  if (run.goal && run.type === 'combo' && cells >= 4) run.goal.done = (run.goal.done ?? 0) + 1;
}

export function tickRun(dt: number) {
  tickFury(dt);
  tickCat(dt);
  const { rising } = difficulty().run;
  if (
    rising &&
    ['room', 'boss'].includes(run.phase) &&
    !(run.phase === 'room' && (run.type === 'survive' || run.type === 'dig')) &&
    (run.risingLeft -= dt) <= 0
  ) {
    run.risingLeft = rising;
    raiseGarbage(1);
  }
  if (run.phase !== 'room' || !run.goal) return;
  if (run.type === 'survive') {
    run.goal.left = Math.max(0, (run.goal.left ?? 0) - dt);
    run.siege -= dt;
    if (run.siege <= 0) {
      run.siege = 8200 - run.floor * 550 - difficulty().run.garbage * 900;
      raiseGarbage(1);
    }
  }
  if (goalProgress() >= 1) finishRoom();
}

export function finishRoom() {
  run.phase = 'done';
  game.score += 500 * run.floor;
  if (run.type === 'dig') achieve('digger');
  earnShards('room');
  winSound();
  bannerShow('ПРОЙДЕНО!', ROOMS[run.type!].name, () => {
    if (run.room === 0) offerCards('Выбери причмочку', openTrivia);
    else giveReward(run.reward, startRunBoss);
  });
}

export function giveReward(kind: RewardKind | null, next: () => void) {
  if (kind === 'relic') offerRelics('Выбери редкую причмочку', next);
  else {
    if (kind === 'heal') burnBottomRows(4);
    offerCards('Выбери причмочку', next);
  }
}

// ---------- викторина ----------
export function openTrivia() {
  hideChoice();
  bannerShow('ВИКТОРИНА', 'Три вопроса. Ответ: 3 ресурса, ошибка: мусорный ряд', () => {
    run.phase = 'trivia';
    run.trivia = { asked: 0, right: 0 };
    quiz.deck = [];
    askTrivia();
  });
}

export function askTrivia() {
  game.state = 'quiz';
  nextQuestion();
  if (quiz.options.length)
    markWrongChoices([
      ...Array(perk('hint')).fill(UPGRADES.hint),
      ...(hasRelic('genius') ? [RELICS.genius] : []),
    ]);
  showQuizPanel();
}

export function answerTrivia(right: boolean) {
  const t = run.trivia;
  if (!t) return;
  t.asked++;
  if (right) {
    t.right++;
    showBonus('Верно!');
    if (hasRelic('genius')) burnBottomRows(1);
  } else showQuizMistake();
  hideQuizPanel();
  if (t.asked < 3) {
    askTrivia();
    return;
  }
  const wrong = 3 - t.right;
  run.trivia = null;
  run.phase = 'done';
  game.state = 'play';
  gainResources(t.right * 3);
  run.lucky = wrong === 0; // без ошибок следующая карточка на выбор из четырёх
  bannerShow(
    `ВЕРНО ${t.right} ИЗ 3`,
    wrong
      ? `Плюс ${resources(t.right * 3)}, мусорных рядов: ${wrong}`
      : 'Плюс 9 ресурсов, а следующий выбор из четырёх',
    () => {
      if (wrong) raiseGarbage(wrong + difficulty().run.garbage + (difficulty().quizGarbage ?? 0));
      if (game.state !== 'over') openDoors();
    },
  );
}

// ---------- двери ----------
// за второй дверью иногда лавка или сундук вместо боя
export function secondDoor(first: RoomType): RoomType {
  if (++run.shopDry > SHOP_PITY || dice() < SHOP_CHANCE) return 'shop';
  return dice() < 0.4 ? 'chest' : pickRoomType([run.type, first]);
}

export const PEACEFUL: Partial<Record<RoomType, () => void>> = { chest: openChest, shop: openShop };
export function openDoors() {
  const first = pickRoomType([run.type]),
    second = secondDoor(first),
    rewards = shuffle<RewardKind>(['card', 'relic', 'heal']);
  run.room = 1;
  openChoice({
    title: 'Куда пойдём?',
    text: 'После комнаты ждёт ' + BOSSES[run.bosses[run.floor - 1]].name,
    options: [first, second].map((type, i) => ({
      icon: ROOMS[type].icon,
      name: ROOMS[type].name,
      kind: ROOMS[type].kind ?? DOOR_REWARDS[rewards[i]].name,
      text: ROOMS[type].text(run.floor),
      note:
        type === 'shop'
          ? 'Сейчас у тебя ' + resources(stockTotal())
          : type === 'chest'
            ? ''
            : 'Награда: ' + DOOR_REWARDS[rewards[i]].text.toLowerCase(),
      rare: type in PEACEFUL || rewards[i] === 'relic',
      pick: PEACEFUL[type] ?? (() => startRoom(type, rewards[i])),
    })),
  });
}

export function openChest() {
  const curse = shuffle(keys(FLOOR_CURSES))[0];
  run.curse = curse;
  offerRelics(
    'Причмочка из сундука',
    startRunBoss,
    'Проклятие до конца этажа: ' + FLOOR_CURSES[curse].toLowerCase(),
  );
}

// ---------- карточки ----------
export function cardOption(id: UpgradeId, next: () => void): ChoiceOption {
  const c = UPGRADES[id],
    level = (run.cards[id] || 0) + 1;
  return {
    icon: c.icon,
    name: c.name,
    kind: c.build,
    text: c.text(level),
    level,
    max: c.max,
    rare: !!c.rare,
    pick() {
      run.cards[id] = level;
      if (id === 'heart') run.lives++;
      next();
    },
  };
}

export function blueprintOption(id: BlueprintId, next: () => void): ChoiceOption {
  const b = BLUEPRINTS[id];
  return {
    ...b,
    kind: 'Чертёж',
    rare: true,
    pick() {
      run.blueprints.push(id);
      renderInventory();
      next();
    },
  };
}

// что ещё можно взять
export const openUpgrades = () =>
  shuffle(
    keys(UPGRADES).filter(
      id => isUnlocked(id) && (run.cards[id] || 0) < UPGRADES[id].max && (!UPGRADES[id].rare || dice() < 0.4),
    ),
  );
export const freeRelics = () =>
  shuffle(keys(RELICS).filter(id => isUnlocked(id) && !run.relics.includes(id)));
export const relicLimit = () => RELIC_LIMIT + (hasRelic('sack') ? 2 : 0) + workshop('slot');

export function offerCards(title: string, next: () => void) {
  const amount = 3 + workshop('fourth') + (run.lucky ? 1 : 0);
  run.lucky = false;
  const roll = () => {
    const upgrades = openUpgrades(),
      prints = shuffle(keys(BLUEPRINTS).filter(id => !run.blueprints.includes(id)));
    // то, что уже есть, попадается чаще: так складывается сборка
    upgrades.sort((a, b) => (run.cards[b] ? 1 : 0) * dice() - (run.cards[a] ? 1 : 0) * dice());
    const picks = upgrades.slice(0, amount).map(id => cardOption(id, next));
    if (prints.length && dice() < 0.35) picks[picks.length - 1] = blueprintOption(prints[0], next);
    return shuffle(picks);
  };
  openChoice({
    title,
    text: 'Этаж ' + run.floor + ' из ' + RUN_FLOORS,
    options: roll(),
    reroll: roll,
    skip: next,
  });
}

export function offerRelics(
  title: string,
  next: () => void,
  text = 'Редкие причмочки меняют правила до конца забега',
) {
  const roll = () =>
    freeRelics()
      .slice(0, 3)
      .map(id => ({
        ...RELICS[id],
        kind: RELICS[id].build,
        rare: true,
        pick: () => takeRelic(id, next),
      }));
  const options = roll();
  if (!options.length) {
    offerCards('Выбери причмочку', next);
    return;
  }
  openChoice({ title, text, options, reroll: roll, skip: next });
}

export function takeRelic(id: RelicId, next: () => void) {
  if (run.relics.length < relicLimit() + (id === 'sack' ? 2 : 0)) {
    run.relics.push(id);
    next();
    return;
  }
  // мест нет: одну придётся оставить
  openChoice({
    title: 'Мест нет. Что выбросить?',
    text: `С собой не больше ${relicLimit()} редких причмочек`,
    options: [...run.relics, id].map(old => ({
      ...RELICS[old],
      kind: old === id ? 'новая' : RELICS[old].build,
      pick() {
        run.relics = [...run.relics, id].filter(r => r !== old);
        next();
      },
    })),
  });
}

// ресурсы копятся быстрее с каждым этажом, поэтому и цены растут вместе с ним
export const rerollPrice = () => (run.freeRolls ? 0 : 3 * run.floor);
export const canReroll = () => stockTotal() >= rerollPrice();

// ---------- босс ----------
export function startRunBoss() {
  hideChoice();
  run.phase = 'boss';
  run.goal = null;
  run.umbrellaUsed = false;
  boss.mode = 'run';
  recallPiece();
  if (game.state === 'over') return;
  resumeRun();
  enterBoss(run.bosses[run.floor - 1]);
  boss.springReady = hasTrophy('clown');
  renderRunPanel();
}

export function finishRunBoss() {
  const key = boss.key!;
  leaveBoss();
  if (run.lives === 1) achieve('brink');
  earnShards('boss', run.floor);
  renderBossPanel();
  game.grid = game.grid.map(r => r.map(() => null));
  run.trophies.push(key);
  run.curse = null;
  run.phase = 'done';
  if (run.floor === RUN_FLOORS) {
    finishRun(true);
    return;
  }
  spawnPiece();
  offerRelics(
    'Добыча с босса',
    nextFloor,
    `Трофей «${TROPHIES[key].name}»: ${TROPHIES[key].text.toLowerCase()}`,
  );
}

export function nextFloor() {
  hideChoice();
  run.floor++;
  run.room = 0;
  setFloorLook();
  bannerShow('ЭТАЖ ' + run.floor, 'Впереди: ' + BOSSES[run.bosses[run.floor - 1]].name, () =>
    startRoom(pickRoomType(), 'card'),
  );
}

// ---------- жизни и конец забега ----------
// true, если жизнь потрачена и игра продолжается
export function spendLife() {
  if (!run.active) return false;
  run.lives--;
  if (run.lives < 1 && hasRelic('breath') && !run.breathUsed) {
    run.breathUsed = true;
    run.lives = 1;
  }
  if (run.lives < 1) return false;
  const top = topRow(),
    cut = Math.max(12, top + Math.ceil((20 - top) / 2)),
    burnt = cellsWhere((c, x, y) => c && y < cut);
  cellsFx(burnt);
  burnt.forEach(([x, y]) => (game.grid[y][x] = null));
  flashScreen(0.7, 600);
  bigBoom();
  shakeScreen(600, 14);
  showBonus('Минус сердце! Верх поля сгорел');
  game.state = 'play';
  renderRunPanel();
  return true;
}

export function finishRun(won: boolean) {
  if (run.climb) {
    if (won) winClimb();
  } else save('run-best', Math.max(loadNumber('run-best', 0), won ? RUN_FLOORS + 1 : run.floor));
  if (won) achieve('winner');
  game.state = 'over';
  if (!won) doomSound();
  boss.items = [];
  game.score = Math.round(game.score * difficulty().run.score);
  showRunResult(won, saveRecord());
}

// ---------- мусор и огонь ----------
export const topRow = () => {
  const y = game.grid.findIndex(r => r.some(Boolean));
  return y < 0 ? 20 : y;
};

export function raiseGarbage(n: number) {
  if (umbrellaBlocks()) n--;
  for (let i = 0; i < n; i++) {
    game.grid.shift();
    game.grid.push(junkRow());
  }
  if (n <= 0) return;
  thud();
  unstick();
  drawGame();
}

export function burnBottomRows(n: number) {
  const cells = cellsWhere((c, x, y) => c && y > 19 - n);
  if (!cells.length) return;
  cellsFx(cells);
  blast(1);
  for (let i = 0; i < n; i++) {
    game.grid.pop();
    game.grid.unshift(Array(10).fill(null));
  }
  unstick();
  drawGame();
}
