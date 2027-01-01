/** битва: ход боя, броски, урон */
import type { BossItem, BossKey } from '../../types';
import { coin, dice, random, randomInt } from '../../common/random';
import { keys } from '../../common/utils';
import { BOARD_COLUMNS } from '../../config/shared/board-size';
import { SCORE_POINTS } from '../../config/shared/score-points';
import {
  BOSS_DAMAGE,
  BOSS_HEAL,
  BOSS_MOVE,
  BOSS_RAGE,
  BOSS_START_LEVEL,
  BOSS_THROW,
  HARD_BOSS,
  ITEM_FALL_CELLS_PER_MS,
  PARRY,
} from '../../config/modes/boss-fight';
import { BOSS_ITEMS } from '../../config/modes/boss-items';
import { RUN_BOSS_HP, RUN_SPEED } from '../../config/modes/rogue-floors';
import { FURY_GAIN } from '../../config/modes/rogue-fury';
import { RELICS_POWER, UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { BOSSES, BOSS_ORDER, THROWABLES } from '../../content/bosses';
import { emit } from '../../events/events';
import { sound, stage } from '../../ports/ports';
import { boss, game, run } from '../../state/state';
import {
  bossLevel,
  bossSide,
  hasCurse,
  isBossFight,
  isEnraged,
  isHardBoss,
  isJunkPaused,
  itemCenter,
  isStalling,
  junkSpeed,
  junkPause,
} from '../../rules/boss';
import { difficulty, setSpeedBase } from '../../rules/difficulty';
import { hasRelic, perk, perkPower } from '../../rules/perks';
import { cellsWhere, topOf } from '../../engine/board';
import { movePiece } from '../../engine/movement';
import { achieve, resetAchievements } from '../match/achievements';
import { landItem } from './boss-effects';
import { clearMarks, freshPhase, hurtTentacle, tickPhase } from './boss-phases';
import { freshTricks, passNotches, stolenTrick, tickTricks } from './boss-tricks';
import { gainFury } from '../tools/fury';
import { gainResources } from '../tools/stock';
import { raiseGarbage, umbrellaBlocks } from '../field/garbage';

// Битва с боссом: ход боя, броски, урон. Что делает каждый предмет, см. boss-effects.
// Что будет после победы, решает тот, кто начал бой: БОСС РАШ (campaign) или забег (run-boss).
let afterFight: () => void;

// босс ходит над полем между тремя точками и замирает на замахе
export function moveBoss(dt: number) {
  if (boss.timer > BOSS_THROW.windupMs || boss.x !== boss.lane) {
    const step = (dt / BOSS_MOVE.perLaneMs) * (isEnraged() ? BOSS_RAGE.moveSpeed : 1);
    boss.x = Math.abs(boss.lane - boss.x) <= step ? boss.lane : boss.x + Math.sign(boss.lane - boss.x) * step;
  }
  boss.laneLeft -= dt;
  if (boss.laneLeft > 0) return;
  boss.laneLeft = random(BOSS_MOVE.minPauseMs, BOSS_MOVE.maxPauseMs) * bossLevel().pace;
  const lanes = [-1, 0, 1].filter(l => l !== boss.lane);
  boss.lane = lanes[randomInt(0, 1)];
}

// боя больше нет. Сбрасываем и dying: пока он стоит, проигрыш не засчитывается
export function leaveBoss() {
  clearMarks();
  Object.assign(boss, {
    key: null,
    dying: false,
    items: [],
    curses: {},
    slippery: 0,
    bombLeft: 0,
    ...freshTricks(),
    ...freshPhase(),
  });
}

export function enterBoss(key: BossKey, onDefeat: () => void) {
  afterFight = onDefeat;
  const b = BOSSES[key],
    order = BOSS_ORDER.indexOf(key),
    hp = Math.round(
      run.active
        ? RUN_BOSS_HP[difficulty().run.floors][run.floor - 1] * (difficulty().run.bossHp ?? bossLevel().hp)
        : b.hp * (isHardBoss() ? HARD_BOSS.hp : 1) * bossLevel().hp,
    );
  Object.assign(boss, {
    key,
    hp,
    maxHp: hp,
    timer: BOSS_THROW.firstPauseMs,
    items: [],
    curses: {},
    slippery: 0,
    bombLeft: 0,
    lastItem: null,
    dying: false,
    finished: false,
    x: 0,
    lane: 0,
    laneLeft: BOSS_MOVE.firstPauseMs,
    springReady: false,
    extra: difficulty().steal ? stolenTrick(key) : null,
    thrown: 0,
    missed: false,
    junkLeft: 0,
    pieceMs: 0,
    pieceSeen: game.pieces,
    stallTold: false,
    ...freshTricks(),
    ...freshPhase(),
  });
  boss.junkLeft = junkPause(key);
  resetAchievements('fight');
  setSpeedBase(
    run.active
      ? RUN_SPEED[run.floor - 1]
      : isHardBoss()
        ? BOSS_START_LEVEL.hard + Math.floor(order / BOSS_START_LEVEL.hardBossesPerLevel)
        : BOSS_START_LEVEL.rush + order,
  );
  game.theme = b.theme;
  emit('themeChanged');
  sound.setTrack(b.track);
  stage.play({ kind: 'bossIntro', boss: b });
  emit('bossMood', 'laugh');
}

export function tickBoss(dt: number) {
  for (const kind of keys(boss.curses)) if ((boss.curses[kind]! -= dt) <= 0) delete boss.curses[kind];
  moveBoss(dt);
  const wasFirstPhase = !boss.isSecondPhase;
  tickPhase(dt);
  if (wasFirstPhase && boss.isSecondPhase)
    gainResources(0, perkPower('snack', UPGRADES_POWER.snack.resources));
  tickTricks(dt);
  tickJunk(dt);
  // бонго: фигура приплясывает
  if (hasCurse('bongo') && (boss.shake -= dt) <= 0) {
    boss.shake = BOSS_ITEMS.bongo.stepMs;
    movePiece(coin() ? -1 : 1);
  }
  const before = boss.timer;
  if (boss.isSecondPhase) return; // во второй фазе мешает правило поля, а не предметы
  boss.timer -= dt;
  if (before > BOSS_THROW.windupMs && boss.timer <= BOSS_THROW.windupMs) {
    emit('bossMood', 'windup');
  }
  if (boss.timer <= 0) {
    boss.timer = bossLevel().throwMs * random(...BOSS_THROW.pauseSpread);
    throwItem();
  }
  for (const item of [...boss.items]) moveItem(item, dt);
}

// Мусор лезет весь бой, в ярости быстрее, а пока игрок тянет с фигурой, вдвое быстрее.
// Щупальце держит столбец: мусор ждёт, и время на фигуру не идёт
function tickJunk(dt: number) {
  if (boss.dying) return;
  if (boss.pieceSeen !== game.pieces) Object.assign(boss, { pieceSeen: game.pieces, pieceMs: 0 });
  if (isJunkPaused()) return;
  boss.pieceMs += dt;
  if (isStalling() && !boss.stallTold) {
    boss.stallTold = true;
    emit('bonus', 'Не тяни! Мусор лезет вдвое быстрее');
  }
  boss.junkLeft -= dt * junkSpeed();
  if (boss.junkLeft > 0) return;
  boss.junkLeft = junkPause(boss.key!);
  raiseGarbage(1);
}

export function throwItem() {
  const { items } = BOSSES[boss.key!],
    kinds = items.filter(k => k !== boss.lastItem),
    kind = kinds[randomInt(0, kinds.length - 1)] ?? items[0],
    wide = THROWABLES[kind].wide ?? 1;
  // по всей ширине поля, но не туда же, куда в прошлый раз, и не вплотную к летящему
  const columns = [...Array(BOARD_COLUMNS - wide + 1).keys()],
    fresh = columns.filter(
      x =>
        Math.abs(x - boss.lastCol) >= BOSS_THROW.minColumnsFromLast &&
        !boss.items.some(o => Math.abs(o.col - x) < BOSS_THROW.minColumnsFromFlying),
    ),
    pool = fresh.length ? fresh : columns;
  const col = pool[randomInt(0, pool.length - 1)];
  boss.lastItem = kind;
  boss.lastCol = col;
  boss.items.push({
    kind,
    wide,
    col,
    y: BOSS_THROW.startRow,
    phase: 'toss',
    t: 0,
    turn: dice(),
    from: boss.x,
    caught: hasRelic('tentacle') && ++boss.thrown % RELICS_POWER.tentacle.every === 0,
  });
  emit('bossMood', 'throw');
}

// предмет кувыркается в полёте: полный оборот за столько мс, у отбитого быстрее; на игру не влияет
const ITEM_TURN_MS = 1100,
  RETURN_TURN_MS = 400;

export function moveItem(item: BossItem, dt: number) {
  item.t += dt;
  item.turn += dt / ITEM_TURN_MS;
  if (item.phase === 'toss') {
    if (item.t >= BOSS_THROW.tossMs) item.phase = 'fall';
    return;
  }
  if (item.phase === 'back') {
    item.turn += dt / RETURN_TURN_MS;
    if (item.t < BOSS_THROW.returnMs) return;
    boss.items = boss.items.filter(o => o !== item);
    if (item.hits) damageBoss(BOSS_DAMAGE.deflect * (1 + UPGRADES_POWER.echo.damageShare * perk('echo')));
    return;
  }
  item.y += ITEM_FALL_CELLS_PER_MS * dt * bossLevel().speed * (isHardBoss() ? HARD_BOSS.speed : 1);
  if (item.y >= PARRY.firstRow && (item.caught || boss.springReady)) {
    if (!item.caught) boss.springReady = false;
    bounceItem(item, bossSide(), true);
    return;
  }
  if (item.y >= PARRY.firstRow && touchesPiece(item)) {
    // предмет летит в ту сторону, с какой стороны от середины фигуры он был
    const offset = itemCenter(item) - pieceCenter(),
      side = bossSide(),
      to = offset < -PARRY.sideCells ? -1 : offset > PARRY.sideCells ? 1 : 0,
      hits = side === 0 || to === side; // босс по центру: годится любая сторона
    bounceItem(item, to, hits);
    if (hits) achieve('parry');
    return;
  }
  const floor = Math.min(...Array.from({ length: item.wide }, (_, i) => topOf(item.col + i)));
  if (item.y < floor - 1) return;
  boss.items = boss.items.filter(o => o !== item);
  if (umbrellaBlocks()) return;
  boss.missed = true;
  landItem(item.kind, item.col);
}

// hits: попадёт ли в босса; промах тоже спасает поле, но урона не даёт
export function bounceItem(item: BossItem, side: number, hits: boolean) {
  Object.assign(item, { phase: 'back', t: 0, side, hits });
  emit('sound', 'deflect');
  if (hits) {
    game.score += SCORE_POINTS.deflectedItem * game.level;
    emit('bonus', 'Точно в босса!');
  } else emit('bonus', 'Мимо! Босс ' + ['слева', 'по центру', 'справа'][bossSide() + 1]);
}

export function pieceCenter() {
  const xs = game.piece.m.flatMap(r => r.map((v, i) => (v ? i : -1)).filter(i => i >= 0));
  return game.piece.x + xs.reduce((a, b) => a + b, 0) / xs.length;
}

export const touchesPiece = (item: BossItem) =>
  game.piece.m.some((r, j) =>
    r.some(
      (v, i) =>
        v &&
        Math.abs(game.piece.x + i - itemCenter(item)) <= PARRY.touchColumns &&
        Math.abs(game.piece.y + j - item.y) <= PARRY.touchRows,
    ),
  );

// сколько прибавляет к удару сборка забега
function damageShare() {
  const { dejavu, kick, finish, grudge } = UPGRADES_POWER;
  const isWeak = boss.hp < boss.maxHp * finish.healthShare;
  return (
    (run.isRewound ? perkPower('dejavu', dejavu.damageShare) : 0) +
    (run.hasHit ? 0 : perkPower('kick', kick.damageShare)) +
    (isWeak ? perkPower('finish', finish.damageShare) : 0) +
    Math.min(grudge.maxShare, Math.max(0, run.quietPieces) * perkPower('grudge', grudge.sharePerPiece))
  );
}

export function damageBoss(points: number) {
  if (!isBossFight() || boss.dying || points <= 0) return;
  points *= 1 + damageShare();
  run.hasHit = true;
  run.quietPieces = -1;
  boss.hp = Math.max(0, boss.hp - Math.round(points));
  emit('bossMood', 'hurt');
  emit('bossNumber', { text: '−' + Math.round(points), color: '#ffd23f' });
  if (boss.hp === 0) {
    defeatBoss();
    return;
  }
  passNotches();
  hurtTentacle(points);
}

export function healBoss(points: number) {
  if (!isBossFight() || boss.dying) return;
  boss.hp = Math.min(boss.maxHp, boss.hp + points);
  emit('bossNumber', { text: '+' + points, color: '#7dff8a' });
}

// новая фигура: считаем шаги бомбы и скользких фигур
export function onBossPiece() {
  if (!isBossFight()) return;
  if (boss.slippery) boss.slippery--;
  if (!boss.bombLeft) return;
  const cells = cellsWhere(c => c === 'bomb');
  if (!cells.length)
    boss.bombLeft = 0; // обезвредили динамитом или киркой
  else if (--boss.bombLeft === 0) {
    emit('sparks', cells);
    cells.forEach(([x, y]) => (game.grid[y][x] = null));
    emit('sound', 'thud');
    emit('bonus', 'Бомба вылечила босса!');
    healBoss(BOSS_HEAL.bomb);
  }
}

export function defeatBoss() {
  clearMarks();
  if (boss.key === 'octopus' && !boss.missed) achieve('dry');
  Object.assign(boss, {
    dying: true,
    items: [],
    curses: {},
    slippery: 0,
    bombLeft: 0,
    ...freshTricks(),
    ...freshPhase(),
  });
  gainFury(FURY_GAIN.bossDefeated);
  game.score += SCORE_POINTS.bossPerNumber * (BOSS_ORDER.indexOf(boss.key!) + 1);
  emit('bossMood', 'hurt');
  stage.play({ kind: 'bossDeath' }, afterFight);
}
