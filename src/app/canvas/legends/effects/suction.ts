/** притяжение и всасывание: как вытягивается, едет и закручивается блок */
import type { Point } from '../../../../domain/types';
import type { MovedBlock, PlacedBlock } from '../../../../domain/arena/field';
import { type BlockPose, drawPosedBlock } from '../arena-painter';
import { portion, pulse } from '../motion';

const QUARTER = Math.PI / 2;
const NARROWING = 0.35; // насколько уже становится то, что вытянули на 1

// Вытянуть всю фигуру вдоль along: щелей между клетками нет, клетка pivot остаётся на месте
export function stretchPose([x, y]: Point, [px, py]: Point, [ax, ay]: Point, amount: number) {
  const long = amount,
    across = -amount * NARROWING,
    x1 = Math.abs(ax) > Math.abs(ay) ? long : across,
    y1 = Math.abs(ax) > Math.abs(ay) ? across : long;
  return { dx: (x - px) * x1, dy: (y - py) * y1, scaleX: 1 + x1, scaleY: 1 + y1 } satisfies BlockPose;
}

export interface SpiralOptions {
  turns?: number; // оборотов вокруг центра за весь путь
  stretch?: number; // во сколько раз вытянуть на самом быстром месте
}

// Блок по спирали уходит в точку to и вытягивается к ней. k: ход от 0 до 1
export function spiralPose(
  from: Point,
  to: Point,
  k: number,
  { turns = 0.6, stretch = 1.5 }: SpiralOptions = {},
) {
  const dx = from[0] - to[0],
    dy = from[1] - to[1],
    gone = k ** 2.4,
    far = Math.hypot(dx, dy) * (1 - gone),
    angle = Math.atan2(dy, dx) + turns * Math.PI * 2 * gone;
  // квадрат одинаков с четырёх сторон: доворачиваем до ближайшей и тянем по ней
  const side = Math.round(angle / QUARTER),
    turn = (angle - side * QUARTER) * Math.min(1, k * 3),
    long = (1 + stretch * pulse(gone)) * (1 - gone ** 5),
    across = (1 - 0.6 * gone) * (1 - gone ** 5),
    isAlongX = side % 2 === 0;
  return {
    dx: to[0] + Math.cos(angle) * far - from[0],
    dy: to[1] + Math.sin(angle) * far - from[1],
    turn,
    scaleX: isAlongX ? long : across,
    scaleY: isAlongX ? across : long,
  } satisfies BlockPose;
}

// Блок съезжает на новое место: по дороге вытянут, у цели чуть сплющен
export function slidePose({ x, y, fromX, fromY }: MovedBlock, k: number): BlockPose {
  const left = 1 - k * k * (3 - 2 * k),
    speed = pulse(k) * Math.min(0.75, 0.42 * Math.hypot(fromX - x, fromY - y)),
    squash = pulse(portion(k, 0.8, 1)) * -0.12,
    amount = speed + squash,
    isAlongX = Math.abs(fromX - x) > Math.abs(fromY - y);
  return {
    dx: (fromX - x) * left,
    dy: (fromY - y) * left,
    scaleX: 1 + (isAlongX ? amount : -amount * NARROWING),
    scaleY: 1 + (isAlongX ? -amount * NARROWING : amount),
  };
}

export interface SuckOptions extends SpiralOptions {
  stagger?: number; // доля времени, на которую дальние отстают от ближних
  calm?: boolean; // без полёта: блоки гаснут на месте, от ближних к дальним
}

// Много блоков разом: ближние уходят первыми
export function drawSucked(
  c: CanvasRenderingContext2D,
  blocks: PlacedBlock[],
  to: Point,
  k: number,
  cell: number,
  { stagger = 0.5, calm = false, ...spiral }: SuckOptions = {},
) {
  const farOf = ({ x, y }: PlacedBlock) => Math.hypot(x - to[0], y - to[1]),
    farthest = Math.max(1, ...blocks.map(farOf));
  for (const block of blocks) {
    const start = (farOf(block) / farthest) * stagger,
      own = portion(k, start, start + 1 - stagger);
    if (own >= 1) continue;
    const pose = calm ? { alpha: 1 - own } : spiralPose([block.x, block.y], to, own, spiral);
    drawPosedBlock(c, block.x, block.y, block.look, cell, pose);
  }
}

// Струи к точке: воздух, который втягивают. side: насколько широко они начинаются, всё в точках холста
export function drawDraught(
  c: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  { time, count = 9, side = 60, size = 3, color, alpha = 0.5 }: DraughtOptions,
) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    far = Math.hypot(dx, dy) || 1,
    isAlongX = Math.abs(dx) > Math.abs(dy);
  const snap = (v: number) => Math.round(v / size) * size;
  c.save();
  c.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const way = time / (520 + 380 * scatter(i + 40)) + scatter(i),
      k = way % 1,
      // на каждом круге своя дорожка
      lane = scatter(i * 7 + Math.floor(way) * 13) * 2 - 1,
      off = (lane * side * (1 - 0.7 * k * k)) / far,
      gone = k * k,
      long = size * (2 + Math.round(k * 9));
    const x = from[0] + dx * gone - dy * off,
      y = from[1] + dy * gone + dx * off,
      back = isAlongX ? -Math.sign(dx) : -Math.sign(dy);
    // хвост в две ступени: ярче у головы
    for (const [share, light] of [
      [1, 0.45],
      [0.45, 1],
    ]) {
      const tail = snap(long * share) || size,
        left = back > 0 ? 0 : -tail;
      c.globalAlpha = alpha * light * Math.min(1, k * 4, (1 - k) * 6);
      if (isAlongX) c.fillRect(snap(x) + left, snap(y), tail, size);
      else c.fillRect(snap(x), snap(y) + left, size, tail);
    }
  }
  c.restore();
}
interface DraughtOptions {
  time: number;
  count?: number;
  side?: number;
  size?: number;
  color: string;
  alpha?: number;
}
// разброс от номера, а не от случая: на паузе картинка стоит
const scatter = (i: number) => {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};

// Квадратные волны сжимаются к телу: видно, что тянет со всех сторон. half: от середины до края
export function drawIntake(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  { from, to, shift, count = 3, color, alpha = 0.5, width = 3 }: IntakeOptions,
) {
  c.save();
  c.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    const k = (shift + i / count) % 1,
      half = from + (to - from) * k * k;
    c.globalAlpha = alpha * Math.min(1, k * 2.5, (1 - k) * 5);
    c.lineWidth = width * (0.6 + 1.6 * k);
    c.beginPath();
    c.roundRect(x - half, y - half, half * 2, half * 2, half * 0.55 * (1 - k) + 6);
    c.stroke();
  }
  c.restore();
}
interface IntakeOptions {
  from: number;
  to: number;
  shift: number; // ход волны, растёт со временем
  count?: number;
  color: string;
  alpha?: number;
  width?: number;
}

// Весь блок наклоняется к точке и вытягивается к ней, оставаясь на своём месте
export function leanPose([x, y]: Point, to: Point, amount: number): BlockPose {
  const [dx, dy] = [to[0] - x, to[1] - y],
    far = Math.hypot(dx, dy) || 1,
    long = 1 + amount,
    across = 1 - amount * NARROWING,
    isAlongX = Math.abs(dx) > Math.abs(dy);
  return {
    dx: (dx / far) * amount * 0.6,
    dy: (dy / far) * amount * 0.6,
    scaleX: isAlongX ? long : across,
    scaleY: isAlongX ? across : long,
  };
}
