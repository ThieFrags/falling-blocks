/** договор легендарного босса и общий ход боя */
import type { Matrix, Point } from '../types';
import { FALL_PAUSE, LANDING_MOVES, LANDING_TIME_MS } from '../config/shared/piece-speed';
import { type AnyBattle, type Battle, emit } from './battle';
import { type Direction, opposite, vectorOf } from './direction';
import { type ArenaField, blocksWhere, createField, takeBlocks } from './field';
import {
  type Flyer,
  advance,
  canAdvance,
  fits,
  landingOf,
  launch,
  place,
  rotate,
  rotateHalf,
  shift,
} from './flight';
import { type QueuedPiece, createQueue, fillQueue } from './piece-queue';

// клавиши стенда; что значит стрелка, зависит от направления полёта, см. steerFlyer
export type ArenaAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'drop'
  | 'cw'
  | 'ccw'
  | 'half'
  | 'hold'
  | 'power' // особый приём игрока у этого босса: F
  | 'powerLeft' // Q
  | 'powerRight'; // E

export interface LegendPhase {
  name: string;
  from: number; // начинается, когда осталась такая доля здоровья; у первой 1
  rule: string; // что делает босс
  help: string; // как ответить
}

// B: состояние боя вместе со своими полями босса
export interface Legend<B extends AnyBattle = AnyBattle> {
  key: string;
  name: string;
  line: string; // что говорит при встрече
  hp: number;
  size: { width: number; height: number };
  phases: LegendPhase[];
  steering?: string; // чем управление отличается от обычного, если отличается
  powers?: Partial<Record<ArenaAction, string>>; // подписи к своим клавишам
  // свои поля состояния; зовётся на каждый новый бой
  extra: () => Omit<B, keyof AnyBattle>;
  setup?: (battle: B) => void; // поле и очередь уже есть, фигуры в ней ещё нет
  dress?: (battle: B, piece: QueuedPiece) => void; // новая фигура в «Дальше»: сторона входа, вид
  launch?: (battle: B, piece: QueuedPiece) => Flyer; // если фигура выходит не у края
  fallMs?: (battle: B) => number;
  act?: (battle: B, action: ArenaAction, isRepeat: boolean) => boolean; // true: обработал сам
  tick?: (battle: B, dt: number) => void; // каждый кадр, пока фигура в полёте
  spawned?: (battle: B) => void;
  resolve: (battle: B, placed: Point[], flyer: Flyer) => void; // фигура легла: ряды, урон, ход босса
  beforeSpawn?: (battle: B) => void; // всё улеглось, фаза верная, следующей фигуры ещё нет
  duePhase?: (battle: B) => number; // если фаза зависит не только от здоровья
  enterPhase?: (battle: B) => void; // battle.phase уже новая
  showcase: (battle: B) => void; // вкладка «Облик»: красивое поле для текущей фазы, ходов на ней нет
  tricks: LegendTrick<B>[];
  scenes: LegendScene<B>[];
}

// кнопка стенда: приём босса прямо сейчас
export interface LegendTrick<B extends AnyBattle = AnyBattle> {
  id: string;
  name: string;
  text: string; // что увидим
  run: (battle: B) => void;
}

// готовая ситуация: поле и очередь расставлены, остаётся сделать ход
export interface LegendScene<B extends AnyBattle = AnyBattle> {
  id: string;
  name: string;
  text: string; // что сделать и чего ждать
  phase?: number;
  set: (battle: B) => void;
}

// hpShare: во сколько раз здоровья больше обычного
export function createBattle<B extends AnyBattle>(legend: Legend<B>, hpShare = 1): B {
  const hp = Math.round(legend.hp * hpShare);
  const base: Battle = {
    field: createField(legend.size.width, legend.size.height),
    flyer: null,
    queue: createQueue(),
    stage: 'resolve',
    hp,
    maxHp: hp,
    phase: 0,
    status: 'play',
    moves: 0,
    events: [],
    steps: [],
    fallTime: 0,
    landTime: 0,
    landMoves: 0,
    isImmortal: false,
    spendHeart: null,
  };
  const battle = { ...base, ...legend.extra() } as B;
  legend.setup?.(battle);
  refill(legend, battle);
  return battle;
}

const refill = <B extends AnyBattle>(legend: Legend<B>, battle: B) =>
  fillQueue(battle.queue, piece => legend.dress?.(battle, piece));

// последняя фаза, порог которой уже пройден
export const phaseByHealth = (phases: LegendPhase[], battle: AnyBattle) =>
  phases.filter(phase => battle.hp <= battle.maxHp * phase.from).length - 1;

// для стенда и готовых ситуаций: сразу нужная фаза с её здоровьем, промежуточные по порядку
export function jumpToPhase<B extends AnyBattle>(legend: Legend<B>, battle: B, phase: number) {
  battle.hp = Math.max(1, Math.round(battle.maxHp * legend.phases[phase].from));
  while (battle.phase < phase) startPhase(legend, battle, battle.phase + 1);
}

function startPhase<B extends AnyBattle>(legend: Legend<B>, battle: B, phase: number) {
  battle.phase = phase;
  emit(battle, { kind: 'phase', phase });
  legend.enterPhase?.(battle);
}

export function lose(battle: AnyBattle) {
  if (battle.status !== 'play') return;
  const blocks = blocksWhere(battle.field, () => true);
  battle.flyer = null;
  if (battle.isImmortal || battle.spendHeart?.()) {
    takeBlocks(
      battle.field,
      blocks.map(({ x, y }): Point => [x, y]),
    );
    battle.stage = 'resolve';
    emit(battle, { kind: 'rescued', blocks });
    return;
  }
  battle.status = 'lost';
  battle.steps = [];
  emit(battle, { kind: 'lost', blocks });
}

export function tickBattle<B extends AnyBattle>(legend: Legend<B>, battle: B, dt: number) {
  if (battle.status !== 'play') return;
  if (battle.steps.length) {
    battle.steps[0].ms -= dt;
    if (battle.steps[0].ms <= 0) battle.steps.shift()!.run();
    return;
  }
  if (battle.stage === 'resolve') {
    const due = legend.duePhase?.(battle) ?? phaseByHealth(legend.phases, battle);
    if (due > battle.phase) {
      startPhase(legend, battle, battle.phase + 1);
      return;
    }
    battle.stage = 'ready';
    legend.beforeSpawn?.(battle);
    return;
  }
  if (battle.stage === 'ready') {
    spawnNext(legend, battle);
    return;
  }
  legend.tick?.(battle, dt);
  if (battle.flyer && battle.stage === 'flight') fall(legend, battle, dt);
}

export function spawnNext<B extends AnyBattle>(legend: Legend<B>, battle: B) {
  const piece = battle.queue.next.shift()!;
  refill(legend, battle);
  battle.queue.canHold = true;
  release(legend, battle, piece);
}

function release<B extends AnyBattle>(legend: Legend<B>, battle: B, piece: QueuedPiece) {
  const flyer =
    legend.launch?.(battle, piece) ?? launch(battle.field, piece.t, piece.look, piece.id, piece.dir);
  Object.assign(battle, { flyer, stage: 'flight', fallTime: 0, landTime: 0, landMoves: 0 });
  emit(battle, { kind: 'spawned', flyer: { ...flyer } });
  if (fits(battle.field, flyer)) legend.spawned?.(battle);
  else lose(battle);
}

// обычное падение: по таймеру, а на опоре пауза, чтобы успеть подвинуть
function fall<B extends AnyBattle>(legend: Legend<B>, battle: B, dt: number) {
  const { field, flyer } = battle;
  if (!canAdvance(field, flyer!)) {
    battle.fallTime = 0;
    battle.landTime += dt;
    if (battle.landTime >= LANDING_TIME_MS) lockFlyer(legend, battle);
    return;
  }
  battle.landTime = 0;
  battle.fallTime += dt;
  if (battle.fallTime < (legend.fallMs?.(battle) ?? FALL_PAUSE.firstLevelMs)) return;
  battle.fallTime = 0;
  advance(field, flyer!);
  battle.landMoves = 0;
}

export function lockFlyer<B extends AnyBattle>(legend: Legend<B>, battle: B) {
  const flyer = battle.flyer!;
  const { placed, outside } = place(battle.field, flyer);
  Object.assign(battle, { flyer: null, stage: 'resolve', moves: battle.moves + 1 });
  emit(battle, { kind: 'locked', cells: placed, look: flyer.look });
  legend.resolve(battle, placed, flyer);
  if (outside) lose(battle);
}

export function slam<B extends AnyBattle>(legend: Legend<B>, battle: B) {
  const from = { ...battle.flyer! };
  Object.assign(battle.flyer!, landingOf(battle.field, battle.flyer!));
  emit(battle, { kind: 'slammed', from, to: { ...battle.flyer! } });
  lockFlyer(legend, battle);
}

function swapHeld<B extends AnyBattle>(legend: Legend<B>, battle: B) {
  const { queue, flyer } = battle;
  if (!queue.canHold || !flyer) return;
  const { id, t, look, dir } = flyer,
    held = queue.held;
  queue.held = { id, t, look, dir };
  if (held)
    release(legend, battle, { ...held, dir }); // сторона входа у хода, а не у фигуры
  else {
    const next = battle.queue.next.shift()!;
    refill(legend, battle);
    release(legend, battle, { ...next, dir });
  }
  queue.canHold = false;
}

// сдвиг или поворот на опоре даёт время заново, но не бесконечно
function refreshLanding(battle: AnyBattle) {
  if (!battle.landTime || battle.landMoves >= LANDING_MOVES) return;
  battle.landTime = 0;
  battle.landMoves++;
}

export function act<B extends AnyBattle>(
  legend: Legend<B>,
  battle: B,
  action: ArenaAction,
  isRepeat = false,
) {
  if (battle.status !== 'play' || battle.steps.length || battle.stage !== 'flight') return;
  if (legend.act?.(battle, action, isRepeat)) return;
  if (!battle.flyer) return;
  if (action === 'hold') {
    if (!isRepeat) swapHeld(legend, battle);
  } else if (action === 'drop') {
    if (!isRepeat) slam(legend, battle);
  } else steerFlyer(battle.field, battle.flyer, action, isRepeat, () => refreshLanding(battle));
}

const ARROWS: Direction[] = ['left', 'right', 'up', 'down'];
const isArrow = (action: ArenaAction): action is Direction => ARROWS.includes(action as Direction);

// Стрелка по полёту ускоряет, поперёк двигает, навстречу поворачивает: при падении вниз это обычное управление
export function steerFlyer(
  field: ArenaField,
  flyer: Flyer,
  action: ArenaAction,
  isRepeat: boolean,
  moved: () => void = () => {},
) {
  if (isArrow(action) && action === flyer.dir) {
    advance(field, flyer);
    return;
  }
  if (isArrow(action) && action !== opposite(flyer.dir)) {
    const [dx, dy] = vectorOf(action);
    if (shift(field, flyer, dx + dy)) moved();
    return;
  }
  if (isRepeat) return;
  const isTurned =
    action === 'half'
      ? rotateHalf(field, flyer)
      : action === 'cw' || action === 'ccw' || isArrow(action)
        ? rotate(field, flyer, action === 'ccw' ? -1 : 1)
        : false;
  if (isTurned) moved();
}

// какая это фигура в начальном положении: для «Дальше» и силуэтов
export const matrixCells = (m: Matrix): Point[] =>
  m.flatMap((row, y) => row.flatMap((v, x): Point[] => (v ? [[x, y]] : [])));
