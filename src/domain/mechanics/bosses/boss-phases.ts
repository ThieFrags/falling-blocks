/** вторая фаза боссов: у каждого своё правило поля */
import type { BossKey, Point, Summon, ToolKey } from '../../types';
import { shuffle } from '../../common/random';
import { keys } from '../../common/utils';
import { LAST_COLUMN, LAST_ROW } from '../../config/shared/board-size';
import {
  PETRIFY,
  ROOTS,
  SECOND_PHASE_HEALTH_SHARE,
  SHORT_CIRCUIT,
  SUMMON,
  SURPRISE_BOX,
  TENTACLE,
  THEFT,
} from '../../config/modes/boss-phases';
import { emit } from '../../events/events';
import { stage } from '../../ports/ports';
import { save } from '../../ports/saves';
import { boss, game, progress } from '../../state/state';
import { boxCorner, ghosts, hasCurse, inPhase, isSummoned } from '../../rules/boss';
import { floorCurse } from '../../rules/perks';
import { canWrap, cellsWhere, petrified, removeCells, topOf } from '../../engine/board';
import { isLanded } from '../../engine/landing';
import { unstick } from '../../engine/movement';

// новый бой
export const freshPhase = () => ({
  isSecondPhase: false,
  summon: null,
  summonRest: 0,
  summoned: [],
  root: null,
  rootRest: 0,
  lastRoot: -1,
  theft: null,
  theftRest: 0,
  grab: null,
  grabRest: 0,
  lastGrab: -1,
  boxIn: 0,
  lastQueued: null,
  isBoxSeen: false,
  shorted: {},
});

const STARTS: Partial<Record<BossKey, () => void>> = {
  // помечаем только новую: остальные игрок в «Дальше» уже видел
  clown: () => Object.assign(boss, { boxIn: 1, lastQueued: lastInQueue() }),
  tree: () => (boss.rootRest = ROOTS.firstPauseMs),
  monkey: () => (boss.theftRest = THEFT.firstPauseMs),
  octopus: () => (boss.grabRest = TENTACLE.firstPauseMs),
  golem: markStone,
  // первый призрак сразу, даже если до засечки далеко
  king: () =>
    Object.assign(boss, { summonRest: SUMMON.firstPauseMs, tricksDue: Math.max(1, boss.tricksDue) }),
};
const TICKS: Partial<Record<BossKey, (dt: number) => void>> = {
  clown: tickBox,
  tree: tickRoot,
  monkey: tickTheft,
  octopus: tickTentacle,
  robot: tickShorts,
  king: tickArmy,
};
// правило кончилось раньше боя: на поле и в «Дальше» от него ничего не остаётся
const ENDS: Partial<Record<BossKey, () => void>> = {
  clown: closeBoxes,
  tree: endRoot,
  monkey: endTheft,
  octopus: endTentacle,
  golem: () => unmark('isStone'),
  robot: () => (boss.shorted = {}),
};

export function tickPhase(dt: number) {
  if (boss.dying) return;
  if (!boss.isSecondPhase) {
    if (boss.hp <= boss.maxHp * SECOND_PHASE_HEALTH_SHARE) startPhase();
    return;
  }
  TICKS[boss.key!]?.(dt);
}

// Здоровье больше не вернёт первую фазу. Объяснение один раз за всё время, потом оно в бестиарии
function startPhase() {
  const key = boss.key!,
    isNew = !progress.phases.includes(key);
  boss.isSecondPhase = true;
  boss.items = [];
  if (isNew) {
    progress.phases.push(key);
    save('boss-phases', JSON.stringify(progress.phases));
  }
  STARTS[key]?.();
  stage.play({ kind: 'bossPhase', boss: key, isNew });
}

// босса больше нет: метки с непоставленных фигур снимаются, корни исчезают, украденное возвращается
export function clearMarks() {
  endTheft();
  removeRoots();
  unmark('isStone');
  unmark('isBoxed');
}

function unmark(mark: 'isStone' | 'isBoxed') {
  for (const p of [game.piece, game.held, ...game.queue]) if (p) Object.assign(p, { [mark]: false });
}

// ---------- Король: армия павших ----------

// правило призрака уже видно в деле: с этого момента идёт отсчёт
const WORKING: Partial<Record<BossKey, () => boolean>> = {
  clown: () => !!game.piece.isBoxed,
  tree: () => !!boss.root?.cells,
  monkey: () => boss.theft?.stage === 'away',
  octopus: () => boss.grab?.stage === 'hold',
  golem: () => !!game.piece.isStone,
};
// игрок справился раньше срока
const BEATEN: Partial<Record<BossKey, () => boolean>> = {
  tree: () => !boss.root && boss.rootRest > 0,
  monkey: () => !boss.theft && boss.theftRest > 0,
  octopus: () => boss.grab?.stage === 'leave',
};

function tickArmy(dt: number) {
  const { summon } = boss;
  if (!summon) {
    boss.summonRest = Math.max(0, boss.summonRest - dt);
    // начатый приём пусть закончится
    if (!boss.summonRest && boss.tricksDue && !boss.trick && callable().length) callGhost();
    return;
  }
  summon.left -= dt;
  if (summon.stage === 'fade') {
    if (boss.grab) tickTentacle(dt); // щупальце уползает
    if (summon.left > 0) return;
    boss.summon = null;
    boss.summonRest = SUMMON.restMs;
    return;
  }
  TICKS[summon.key]?.(dt);
  if (BEATEN[summon.key]?.()) endGhost(summon);
  else if (summon.stage === 'wait') {
    if (summon.left <= 0 || (WORKING[summon.key]?.() ?? true))
      Object.assign(summon, { stage: 'active', left: SUMMON.durationMs });
  } else if (summon.left <= 0) endGhost(summon);
}

// Бабиздюле нужна фигура в Hold: без неё призыв прошёл бы впустую
const callable = () => ghosts().filter(k => k !== 'monkey' || canSteal());

// сначала те, кто ещё не приходил; один и тот же дважды подряд, только если больше некому
function callGhost() {
  const all = shuffle(callable()),
    { summoned } = boss,
    key =
      all.find(k => !summoned.includes(k)) ?? all.find(k => k !== summoned[summoned.length - 1]) ?? all[0];
  boss.tricksDue--;
  summoned.push(key);
  boss.summon = { key, stage: 'wait', left: SUMMON.maxWaitMs };
  STARTS[key]?.();
  Object.assign(boss, { rootRest: 0, theftRest: 0, grabRest: 0 }); // призраку ждать некогда
  if (key === 'clown') markBox();
  emit('sound', 'prank');
  emit('bossMood', 'laugh');
}

function endGhost(summon: Summon) {
  ENDS[summon.key]?.();
  Object.assign(summon, { stage: 'fade', left: SUMMON.fadeMs });
  emit('sound', 'hiss');
}

// одна помеченная фигура за раз: следующая, когда прошлая легла
function markNear(mark: 'isStone' | 'isBoxed', place: number) {
  if (game.piece[mark] || game.queue.some(p => p[mark])) return;
  const piece = game.queue[place];
  if (piece) piece[mark] = true;
}

// ---------- Гад: коробка с сюрпризом ----------

const lastInQueue = () => game.queue[game.queue.length - 1];

// В «Дальше» пришла новая фигура. После динамита и часов очередь длиннее, и новой нет: такой выход не в счёт
export function markBox() {
  if (isSummoned('clown')) markNear('isBoxed', SUMMON.markPlace);
  if (!inPhase('clown') || isSummoned('clown') || lastInQueue() === boss.lastQueued) return;
  const piece = lastInQueue();
  boss.lastQueued = piece;
  if (--boss.boxIn > 0) return;
  boss.boxIn = SURPRISE_BOX.every;
  piece.isBoxed = true;
}

// на опоре открывается сразу: пока время на опоре идёт, фигуру ещё можно повернуть
function tickBox() {
  if (game.piece.isBoxed && (boxCorner(game.piece)[1] >= SURPRISE_BOX.openAfterRows || isLanded())) openBox();
}

export function openBox(inHold = false) {
  if (!game.piece.isBoxed) return;
  const [x, y] = boxCorner(game.piece);
  game.piece.isBoxed = false;
  emit('boxOpened', { x, y, inHold });
  if (!boss.isBoxSeen) emit('bonus', 'Сюрприз! Коробка открылась');
  boss.isBoxSeen = true;
}

function closeBoxes() {
  openBox();
  unmark('isBoxed');
}

// ---------- Баобабыч: корни ----------

const rootCells = () => cellsWhere(c => c === 'root');

function removeRoots() {
  const cells = rootCells();
  if (cells.length) removeCells(cells);
  return cells;
}

// Лезет там, где столбец выше: в пустой колодец у стены он сам собирал бы игроку ряды.
// Столбцы вровень: у другой стены, чем в прошлый раз
function pickRootColumn() {
  const walls = shuffle([0, LAST_COLUMN]).sort((a, b) => topOf(a) - topOf(b)),
    [high, low] = walls;
  return topOf(high) === topOf(low) && high === boss.lastRoot ? low : high;
}

function tickRoot(dt: number) {
  const { root } = boss;
  if (!root) {
    if ((boss.rootRest -= dt) > 0) return;
    const col = pickRootColumn();
    boss.lastRoot = col;
    boss.root = { col, cells: 0, left: ROOTS.warningMs };
    emit('bossMood', 'windup');
    emit('sound', 'prank');
    return;
  }
  // ряд через корень собран, или его разбили инструментом
  if (rootCells().length < root.cells) {
    witherRoot();
    return;
  }
  if ((root.left -= dt) > 0) return;
  root.left = isSummoned('tree') ? SUMMON.rootGrowMs : ROOTS.growMs;
  growRoot();
}

// весь столбец поднимается на клетку
function growRoot() {
  const root = boss.root!,
    { col } = root;
  if (root.cells >= ROOTS.maxCells || topOf(col) <= ROOTS.freeRows) return;
  for (let y = 0; y < LAST_ROW; y++) game.grid[y][col] = game.grid[y + 1][col];
  game.grid[LAST_ROW][col] = 'root';
  root.cells++;
  unstick();
  emit('rootGrew', col);
  emit('sound', 'thud');
  if (root.cells > 1) return;
  emit('bossMood', 'throw');
  emit('bonus', 'Корень! Собери ряд через него');
}

function witherRoot() {
  const cells = removeRoots();
  boss.root = null;
  boss.rootRest = ROOTS.restMs;
  if (cells.length) emit('sparks', cells);
  unstick();
  emit('sound', 'hiss');
  emit('bonus', 'Корень засох!');
}

function endRoot() {
  if (boss.root?.cells) witherRoot();
  boss.root = null;
}

// ---------- Бабиздюля: воровка ----------

// Hold и так закрыт проклятием или замком: кража ничего бы не изменила
const canSteal = () => !!game.held && !hasCurse('lock') && !floorCurse('hold');

function tickTheft(dt: number) {
  const { theft } = boss;
  if (!theft) {
    // Hold пуст: ждёт, пока в нём что-то появится
    if ((boss.theftRest -= dt) > 0 || !canSteal()) return;
    boss.theft = { stage: 'warn', left: THEFT.warningMs, rows: 0, piece: null };
    emit('bossMood', 'windup');
    emit('sound', 'prank');
    return;
  }
  theft.left = Math.max(0, theft.left - dt);
  if (theft.left) return;
  if (theft.stage === 'away') giveBack('Надоело! Забирай свою фигуру');
  else if (canSteal()) steal();
  else endTheft();
}

function steal() {
  boss.theft = { stage: 'away', left: THEFT.maxMs, rows: 0, piece: game.held };
  game.held = null;
  emit('bonus', 'Украла фигуру из Hold!');
  emit('bossMood', 'throw');
  emit('sound', 'thud');
}

// ряды, убранные, пока она держит фигуру
export function countTheftRows(rows: number) {
  const { theft } = boss;
  if (theft?.stage !== 'away') return;
  theft.rows += rows;
  if (theft.rows >= THEFT.rowsToReturn) giveBack('Уронила твою фигуру!');
}

function giveBack(text: string) {
  endTheft();
  emit('heldReturned', game.held!);
  emit('bonus', text);
  emit('sound', 'hiss');
}

function endTheft() {
  const { theft } = boss;
  if (!theft) return;
  if (theft.piece) game.held = theft.piece; // пока фигура у босса, Hold закрыт и пуст
  boss.theft = null;
  boss.theftRest = THEFT.restMs;
}

// ---------- Спрут: щупальце ----------

// целится туда, где ниже всего: чаще всего это колодец под палку. Два раза подряд один столбец не берёт
function aimTentacle() {
  const columns = shuffle(TENTACLE.columns.filter(x => x !== boss.lastGrab)),
    lowest = Math.max(...columns.map(topOf));
  return columns.find(x => topOf(x) === lowest)!;
}

const pieceIn = (col: number) => game.piece.m.some(r => r.some((v, i) => v && game.piece.x + i === col));

function tickTentacle(dt: number) {
  const { grab } = boss;
  if (!grab) {
    if ((boss.grabRest -= dt) > 0) return;
    const col = aimTentacle();
    boss.lastGrab = col;
    boss.grab = {
      col,
      stage: 'warn',
      left: TENTACLE.warningMs,
      damage: 0,
      holdMs: isSummoned('octopus') ? SUMMON.durationMs : TENTACLE.holdMs,
    };
    emit('sound', 'prank');
    emit('bossMood', 'windup');
    return;
  }
  grab.left = Math.max(0, grab.left - dt);
  if (grab.left) return;
  if (grab.stage === 'warn') {
    if (pieceIn(grab.col)) return; // фигуру не давит: ждёт, пока она уйдёт
    Object.assign(grab, { stage: 'hold', left: grab.holdMs });
    emit('bonus', 'Щупальце схватило столбец!');
    emit('bossMood', 'throw');
    emit('sound', 'thud');
  } else if (grab.stage === 'hold') releaseTentacle();
  else {
    boss.grab = null;
    boss.grabRest = TENTACLE.restMs;
  }
}

function releaseTentacle() {
  Object.assign(boss.grab!, { stage: 'leave', left: TENTACLE.leaveMs });
  emit('sound', 'hiss');
}

function endTentacle() {
  if (boss.grab?.stage === 'hold') releaseTentacle();
  else if (boss.grab?.stage === 'warn') boss.grab = null;
}

// урон, пока щупальце держит столбец
export function hurtTentacle(points: number) {
  const { grab } = boss;
  if (grab?.stage !== 'hold') return;
  grab.damage += points;
  if (grab.damage < TENTACLE.releaseDamage) return;
  releaseTentacle();
  emit('bonus', 'Щупальце отпустило!');
}

// ---------- Гранит: окаменение ----------

// Следующая каменная всегда видна в «Дальше». Спрятанная в Hold не в счёт: иначе камней больше не было бы
export function markStone() {
  if (!inPhase('golem')) return;
  // текущая уже на поле, помеченная выйдет через every − 1 фигур
  markNear('isStone', isSummoned('golem') ? SUMMON.markPlace : PETRIFY.every - 2);
}

// фигура легла: её клетки каменеют
export function petrifyPiece(placed: Point[]) {
  if (!game.piece.isStone) return;
  const cells = placed.filter(([x, y]) => canWrap(game.grid[y][x]));
  for (const [x, y] of cells) game.grid[y][x] = petrified(game.grid[y][x]!);
  if (!cells.length) return;
  emit('petrified', cells);
  emit('bossMood', 'throw');
  emit('sound', 'thud');
}

// ---------- Вольт: короткое замыкание ----------

export function shortCircuit(what: ToolKey | 'hold') {
  if (!inPhase('robot')) return;
  boss.shorted[what] = SHORT_CIRCUIT.offMs;
  emit('shorted', what);
  emit('bossMood', 'throw');
}

function tickShorts(dt: number) {
  for (const what of keys(boss.shorted)) if ((boss.shorted[what]! -= dt) <= 0) delete boss.shorted[what];
}
