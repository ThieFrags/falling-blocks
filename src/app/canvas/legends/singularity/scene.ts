/** Сингулярность: состояние картинки, ход времени и отклик на события боя */
import { reducedMotion } from '../../../common/dom';
import type { Point } from '../../../../domain/types';
import { type Direction, vectorOf } from '../../../../domain/arena/direction';
import type { MovedBlock, PlacedBlock } from '../../../../domain/arena/field';
import { type Flyer, flyerCells } from '../../../../domain/arena/flight';
import type { Core } from '../../../../domain/arena/mechanics/core-body';
import { COLORS } from '../../../../domain/config/shared/piece-shapes';
import { SINGULARITY } from '../../../../domain/config/modes/legend-singularity';
import type {
  Quarter,
  SingularityBattle,
  SingularityEvent,
} from '../../../../domain/mechanics/legends/singularity/singularity-state';
import type { CommonEvent } from '../../../../domain/arena/battle';
import { type BlockLayer, createBlockLayer } from '../effects/block-layer';
import { type PixelLayer, createPixelLayer } from '../effects/pixel-layer';
import { createShatter } from '../effects/shatter';
import { type Spark, burst, tickSparks } from '../effects/sparks';
import { type Swirl, createSwirl } from '../effects/swirl';
import {
  type Motions,
  addMotion,
  createMotions,
  easeInOut,
  easeOut,
  portion,
  progressOf,
  startMotion,
  stopMotion,
} from '../motion';
import { CELL, LAYER, MINT, PIXEL, STAGES } from './looks';

const { ms } = SINGULARITY;
// Удар укладывается в то, что ждёт бой; отдача тянется поверх следующей фигуры
export const SHOW_MS = {
  locked: 130,
  slam: 200,
  damage: 950,
  ready: 700,
  face: ms.face,
  faceEcho: 700,
  refused: 360,
  peek: 260,
  eyeHit: ms.eyeHit + 500,
  shellClosed: ms.shellClosed,
  shellBurst: ms.shellBurst + 500,
  pull: ms.pull,
  inhale: ms.inhale,
  miss: ms.miss,
  mark: 600,
  entryTurn: ms.entryTurn,
  drift: 260,
  inhaleCharge: ms.inhaleCharge,
  gulpCharge: ms.gulpCharge,
  gulp: ms.gulp,
  digest: 520,
  choke: ms.choke,
  spinCharge: ms.spinCharge,
  spin: ms.spin,
  grow: ms.grow,
  reverse: 800,
  shift: ms.phase,
  warn: 480,
  hungry: 800,
  won: 3400,
  lost: 2700,
  rescued: 900,
} as const;

export interface Wave {
  x: number; // в точках поля
  y: number;
  radius: number;
  color: string;
}
export interface FaceBurst {
  faces: { dir: Direction; blocks: PlacedBlock[] }[];
  moves: MovedBlock[];
}
export interface Gulp {
  dir: Direction;
  eaten: PlacedBlock[];
  moves: MovedBlock[];
}
export interface Damage {
  x: number;
  y: number;
  points: number;
  isHeal: boolean;
}

export interface Scene {
  motions: Motions;
  sparks: Spark[];
  layer: BlockLayer;
  body: PixelLayer;
  dust: Swirl; // редкая пыль по всему полю, медленно падает к кубу
  chips: Swirl; // кольцо обломков второй стадии
  embers: Swirl; // внутри дыры
  angle: number; // оборот кольца; скорость меняется плавно, поэтому копим
  speed: number;
  fall: number;
  breath: number;
  tension: number; // насколько близка угроза, 0…1
  gaze: Point;
  drift: { id: number; x: number; y: number; dx: number; dy: number }; // фигура догоняет свою клетку
  demo: SingularityBattle | null; // вкладка «Облик»: примерный бой вместо настоящего
  fed: number; // каким сытым куб был в прошлом кадре
  isDemoOver: boolean;
  script: { at: number; run: () => void }[]; // что случится чуть позже
}

export const createScene = (): Scene => ({
  motions: createMotions(),
  sparks: [],
  layer: createBlockLayer(),
  body: createPixelLayer(LAYER, LAYER),
  dust: createSwirl(46, {
    inner: 2.6 * CELL,
    outer: 12 * CELL,
    size: [PIXEL, PIXEL * 2 - 1],
    colors: ['#ffffff'],
  }),
  chips: createSwirl(46, {
    inner: 38,
    outer: 62,
    size: [2, 5],
    colors: ['#8a3fc0', '#d45cff', '#4a2c78', '#321d54', '#b98ae0'],
  }),
  embers: createSwirl(16, { inner: 9, outer: 21, size: [1, 1], colors: ['#ff5fa2', '#ffe0ec', '#ffa94a'] }),
  angle: 0,
  speed: 0,
  fall: 0,
  breath: 0,
  tension: 0,
  gaze: [0, 0],
  drift: { id: -1, x: 0, y: 0, dx: 0, dy: 0 },
  demo: null,
  fed: 0,
  isDemoOver: false,
  script: [],
});

export const centerOf = ({ x, y, size }: Core): Point => [x + size / 2, y + size / 2];
// середина грани, край тела; в клетках
export function facePoint(core: Core, dir: Direction, inside = 0): Point {
  const [cx, cy] = centerOf(core),
    [dx, dy] = vectorOf(dir),
    far = core.size / 2 - inside;
  return [cx - dx * far, cy - dy * far];
}
export function flyerCenter(flyer: Flyer): Point {
  const cells = flyerCells(flyer);
  return [
    cells.reduce((sum, [x]) => sum + x, 0) / cells.length + 0.5,
    cells.reduce((sum, [, y]) => sum + y, 0) / cells.length + 0.5,
  ];
}

// ---------- время ----------
const RING_SPEED = 0.0011; // оборот кольца, радиан за мс
const TENSION: Record<number, number> = { 0: 1, 1: 0.7, 2: 0.4 };
const follow = (value: number, goal: number, dt: number, slowness: number) =>
  goal + (value - goal) * Math.exp(-dt / slowness);

function gazeGoal(scene: Scene, battle: SingularityBattle): Point {
  const [cx, cy] = centerOf(battle.core);
  const { flyer, eye, threat } = battle;
  if (progressOf(scene.motions, 'peekOpen') !== null && eye) return aim(eye.cell[0] - cx, eye.cell[1] - cy);
  if (threat?.kind === 'gulp' && threat.dir && threat.left < 1) {
    const [dx, dy] = vectorOf(threat.dir);
    return [-dx, -dy];
  }
  if (!flyer) return [0, 0];
  const [x, y] = flyerCenter(flyer);
  return aim(x - cx, y - cy);
}
const aim = (dx: number, dy: number): Point => {
  const far = Math.max(4, Math.hypot(dx, dy));
  return [dx / far, dy / far];
};

export function tickScene(scene: Scene, real: SingularityBattle, dt: number) {
  const running = scene.script;
  if (running.length) {
    for (const step of running) step.at -= dt;
    scene.script = running.filter(step => step.at > 0);
    for (const step of running) if (step.at <= 0) step.run();
  }
  const battle = scene.demo ?? real,
    look = STAGES[battle.phase],
    calm = reducedMotion() ? 0.25 : 1,
    { threat } = battle;
  scene.tension = follow(scene.tension, threat ? (TENSION[threat.left] ?? 0.2) : 0, dt, 260);
  scene.breath += ((dt * Math.PI * 2) / look.breathMs) * (1 + scene.tension * 0.8);
  scene.speed = follow(scene.speed, battle.course.step * (1 + scene.tension), dt, 240);
  scene.angle += scene.speed * RING_SPEED * dt * calm;
  const suction = threat?.kind === 'inhale' ? scene.tension * 5 : 0,
    isHeld = progressOf(scene.motions, 'refused') !== null;
  scene.fall += dt * 0.00004 * (1 + battle.phase * 0.8 + suction) * calm * (isHeld ? 0 : 1);
  const goal = gazeGoal(scene, battle);
  scene.gaze = [follow(scene.gaze[0], goal[0], dt, 120), follow(scene.gaze[1], goal[1], dt, 120)];
  followFlyer(scene, battle, dt);
  if (scene.fed > 0 && !battle.fed) startMotion(scene.motions, 'hungry', SHOW_MS.hungry);
  scene.fed = battle.fed;
  const [cx, cy] = centerOf(battle.core);
  // куба больше нет: тянуть искры некому
  const force = battle.status === 'won' ? 0 : 500 + battle.phase * 130;
  tickSparks(scene.sparks, dt, 0, { x: cx * CELL, y: cy * CELL, force });
}

// фигура шагает по клеткам, а глаз видит плавный полёт
function followFlyer({ drift }: Scene, { flyer }: SingularityBattle, dt: number) {
  if (!flyer) {
    drift.id = -1;
    return;
  }
  const [dx, dy] = [drift.x - flyer.x, drift.y - flyer.y];
  if (drift.id !== flyer.id || Math.abs(dx) + Math.abs(dy) > 2) Object.assign(drift, { dx: 0, dy: 0 });
  else Object.assign(drift, { dx: drift.dx + dx, dy: drift.dy + dy });
  Object.assign(drift, { id: flyer.id, x: flyer.x, y: flyer.y });
  drift.dx = follow(drift.dx, 0, dt, 38);
  drift.dy = follow(drift.dy, 0, dt, 38);
}

export function endDemo(scene: Scene) {
  scene.demo = null;
  scene.isDemoOver = false;
  scene.script = [];
  scene.motions.list = [];
  scene.sparks.length = 0;
}

// ---------- события ----------
export const wave = (scene: Scene, [x, y]: Point, radius: number, color: string, length = 520) =>
  addMotion<Wave>(scene.motions, 'wave', length, { x: x * CELL, y: y * CELL, radius: radius * CELL, color });

// анимация начнётся позже: пока идёт отсрочка, её ход равен нулю
function startLater<D>(motions: Motions, id: string, length: number, delay: number, data?: D) {
  startMotion(motions, id, length, data);
  motions.list.at(-1)!.t = -delay;
}

const spray = (scene: Scene, [x, y]: Point, colors: string[], count: number, speed = 220) =>
  burst(scene.sparks, x * CELL, y * CELL, colors, { count, speed, size: 6, life: 800 });

// Стенд начал бой сразу с поздней стадии: события переходов пришли, а ждать их бой не стал
const isShown = (scene: Scene, battle: SingularityBattle) => scene.demo !== null || battle.steps.length > 0;

type AnyEvent = CommonEvent | SingularityEvent;
type Handlers = {
  [K in AnyEvent['kind']]?: (
    scene: Scene,
    battle: SingularityBattle,
    event: Extract<AnyEvent, { kind: K }>,
  ) => void;
};

const start = <D>(scene: Scene, id: keyof typeof SHOW_MS, data?: D) =>
  startMotion(scene.motions, id, SHOW_MS[id], data);
const lightOf = (battle: SingularityBattle) => STAGES[battle.phase].light;

const HANDLERS: Handlers = {
  slammed: (scene, _, { from, to }) => start(scene, 'slam', { from, to }),
  locked: (scene, _, { cells }) => start(scene, 'locked', { cells }),
  damaged(scene, battle, { points, at, source }) {
    const [x, y] = at ?? centerOf(battle.core);
    addMotion<Damage>(scene.motions, 'damage', SHOW_MS.damage, { x: x + 0.5, y, points, isHeal: false });
    // подавился: урон виден, когда закашлялся
    if (source === 'choke') scene.motions.list.at(-1)!.t = -SHOW_MS.choke * CHOKE_COUGH;
  },
  phase(scene, battle, { phase }) {
    if (!isShown(scene, battle)) return;
    startMotion(scene.motions, 'shift', SHOW_MS.shift, { from: phase - 1, to: phase });
    scene.script.push({
      at: SHOW_MS.shift * 0.45,
      run: () => wave(scene, centerOf(battle.core), 9, STAGES[phase].light, 700),
    });
  },
  faceReady(scene, _, { dir, cells }) {
    startMotion(scene.motions, `ready-${dir}`, SHOW_MS.ready, { cells });
    for (const [x, y] of cells) spray(scene, [x + 0.5, y + 0.5], [MINT, '#ffffff'], 2, 90);
  },
  faceDischarged(scene, battle, { faces, moves }) {
    start<FaceBurst>(scene, 'face', { faces, moves });
    start(scene, 'faceEcho', { dirs: faces.map(face => face.dir) });
    for (const { dir, blocks } of faces) {
      wave(scene, facePoint(battle.core, dir), 4.5, MINT);
      for (const { x, y } of blocks) spray(scene, [x + 0.5, y + 0.5], [MINT, '#ffffff'], 3, 260);
    }
  },
  dischargeRefused: scene => start(scene, 'refused'),
  turnRefused: scene => start(scene, 'refused'),
  holdRefused: scene => start(scene, 'refused'),
  eyeOpened: (scene, _, event) => startMotion(scene.motions, 'peekOpen', SHOW_MS.peek, event),
  eyeClosed: (scene, _, event) => startMotion(scene.motions, 'peekClose', SHOW_MS.peek, event),
  eyeHit(scene, battle, { cell, dir }) {
    start(scene, 'eyeHit', { cell, dir });
    const at: Point = [cell[0] + 0.5, cell[1] + 0.5];
    wave(scene, at, 5, '#ffffff');
    spray(scene, at, ['#ffffff', lightOf(battle)], 26, 320);
  },
  shellClosed: (scene, _, { cells }) => start(scene, 'shellClosed', { cells }),
  shellBurst(scene, battle, { blocks, wave: number }) {
    const center = centerOf(battle.core);
    stopMotion(scene.motions, 'shellClosed');
    start(scene, 'shellBurst', { shards: createShatter(blocks, center, { speed: 8, returning: 0.55 }) });
    wave(scene, center, 11, MINT, 700);
    wave(scene, center, 7, '#ffffff', 460);
    if (number > 1) wave(scene, center, 13, lightOf(battle), 900);
    spray(scene, center, [MINT, '#ffffff', lightOf(battle)], 50, 520);
  },
  pulled(scene, battle, { reason, moves }) {
    start(scene, reason === 'inhale' ? 'inhale' : 'pull', { moves });
    if (reason !== 'inhale') return;
    // постройка с размаху встаёт на новые места: из-под блоков летит пыль
    scene.script.push({
      at: SHOW_MS.inhale * 0.62,
      run() {
        for (const { x, y } of moves) spray(scene, [x + 0.5, y + 0.5], [lightOf(battle), '#ffffff'], 2, 150);
      },
    });
  },
  missSwallowed(scene, battle, { blocks, healed }) {
    start(scene, 'miss', { blocks });
    startLater(scene.motions, 'digest', SHOW_MS.digest, SHOW_MS.miss * 0.8);
    heal(scene, battle, healed, SHOW_MS.miss);
  },
  marked: (scene, _, event) => start(scene, 'mark', event),
  entryTurned: (scene, _, event) => start(scene, 'entryTurn', event),
  rescueClosed(scene, _, { isSaved }) {
    if (isSaved) start(scene, 'mark', { gained: false });
  },
  threatened: (scene, _, { threat }) => start(scene, 'warn', { threat }),
  threatTicked: (scene, _, { threat }) => start(scene, 'warn', { threat }),
  threatDropped: scene => start(scene, 'refused'),
  drifted: (scene, _, event) => start(scene, 'drift', event),
  inhaleCharging: scene => start(scene, 'inhaleCharge'),
  gulpCharging: (scene, _, { dir }) => start(scene, 'gulpCharge', { dir }),
  gulped(scene, battle, { dir, eaten, moves, healed }) {
    start<Gulp>(scene, 'gulp', { dir, eaten, moves });
    startLater(scene.motions, 'digest', SHOW_MS.digest, SHOW_MS.gulp * 0.7, { dir });
    heal(scene, battle, healed, SHOW_MS.gulp * 0.7);
  },
  choked(scene, battle, { dir, blocks, moves }) {
    const mouth = facePoint(battle.core, dir);
    start(scene, 'choke', {
      dir,
      blocks,
      moves,
      shards: createShatter(blocks, facePoint(battle.core, dir, 1.5), { speed: 9 }),
    });
    scene.script.push({
      at: SHOW_MS.choke * CHOKE_COUGH,
      run() {
        wave(scene, mouth, 6, '#ffffff');
        spray(scene, mouth, [lightOf(battle), '#ffffff', MINT], 36, 460);
      },
    });
  },
  spinCharging: (scene, _, { quarter }) => start(scene, 'spinCharge', { quarter }),
  spun: (scene, _, event) => start(scene, 'spin', event),
  grew(scene, battle, event) {
    if (!isShown(scene, battle)) return;
    start(scene, 'grow', event);
    scene.script.push({
      at: SHOW_MS.grow * GROW_PUSH,
      run: () => wave(scene, centerOf(battle.core), 10, '#ffffff', 700),
    });
  },
  courseReversed: scene => start(scene, 'reverse'),
  won(scene, battle) {
    // добили оболочкой или гранью: гибель начинается, когда удар доиграл
    const wait = Math.max(0, ...['shellBurst', 'face', 'eyeHit'].map(id => leftOf(scene, id))),
      [x, y] = centerOf(battle.core);
    startLater(scene.motions, 'won', SHOW_MS.won, wait);
    // всё, что он проглотил за бой, вылетает обратно
    scene.script.push({
      at: wait + SHOW_MS.won * WON_BLAST,
      run: () =>
        burst(scene.sparks, x * CELL, y * CELL, COLORS, { count: 170, speed: 640, size: 11, life: 1500 }),
    });
  },
  lost: (scene, _, { blocks }) => start(scene, 'lost', { blocks }),
  rescued: (scene, _, { blocks }) => start(scene, 'rescued', { blocks }),
};

export const WON_BLAST = 0.75; // когда из точки вырывается всё проглоченное
export const CHOKE_COUGH = 0.45; // когда куб откашливается
export const GROW_PUSH = 0.7; // когда тело толчком становится больше

const leftOf = ({ motions }: Scene, id: string) => {
  const motion = motions.list.find(m => m.id === id);
  return motion ? (motion.ms - motion.t) * 0.6 : 0;
};
// цифра всплывает, когда проглоченное дошло до середины
function heal(scene: Scene, battle: SingularityBattle, points: number, delay: number) {
  if (points <= 0) return;
  const [x, y] = centerOf(battle.core);
  addMotion<Damage>(scene.motions, 'damage', SHOW_MS.damage, { x, y, points, isHeal: true });
  scene.motions.list.at(-1)!.t = -delay;
}

export function reactTo(scene: Scene, battle: SingularityBattle, event: AnyEvent) {
  const handler = HANDLERS[event.kind] as ((s: Scene, b: SingularityBattle, e: AnyEvent) => void) | undefined;
  handler?.(scene, battle, event);
}

const LEAN = 0.07; // замах перед поворотом и перелёт после него, в долях четверти

// угол, на который постройка сейчас отвёрнута от своего места
export function buildTurn({ motions }: Scene) {
  const charge = motions.list.find(m => m.id === 'spinCharge'),
    spin = motions.list.find(m => m.id === 'spin'),
    moving = spin ?? charge;
  if (!moving) return 0;
  const { quarter } = moving.data as { quarter: Quarter },
    side = (quarter * Math.PI) / 2,
    k = Math.max(0, moving.t / moving.ms);
  if (moving === charge) return -side * LEAN * easeOut(Math.min(1, k * 2));
  const way = (1 + LEAN / 2) * easeInOut(portion(k, 0, 0.8)) - (LEAN / 2) * portion(k, 0.8, 1);
  return -side * (1 + LEAN) * (1 - way);
}
