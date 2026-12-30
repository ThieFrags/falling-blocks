/** Архитектор: богомол из чертежей и инструментов, рисунок по пикселям */
import type { Point } from '../../../../domain/types';
import { clamp } from '../../../../domain/common/utils';
import { type PixelPainter, pixelPainter } from '../../sprites/pixels';
import { easeInOut, mix, portion } from '../motion';

export const SPRITE_W = 130,
  SPRITE_H = 213;
const FLOOR = 206;

export type Mood = 'calm' | 'work' | 'angry' | 'hurt' | 'glad';

export interface ArchitectPose {
  time: number;
  open: number; // 0 рулоны за спиной, 1 раскрыты крыльями
  hand: Point; // кончик карандаша, в пикселях спрайта
  mood: Mood;
  crouch: number; // приседает, пиксели
  lean: number; // корпус вбок, пиксели; минус к полю
  hat: number; // каска подпрыгнула, пиксели
  isStill: boolean; // без тряски и частых движений
  strike: number | null; // молот: 0 внизу, 1 занесён; null: молота нет
}

const INK = '#120c16',
  BLUE = '#2f6fe0',
  DEEP = '#1c489f',
  PALE = '#6fa8ff',
  LINE = '#eaf3ff',
  PAPER = '#3f7ff0',
  YELLOW = '#ffc928',
  AMBER = '#d9901f',
  CREAM = '#fff0a8',
  STEEL = '#b9c5dc',
  SHADE = '#7484a6',
  WOOD = '#f0b45c';

const between = (a: Point, b: Point, k: number): Point => [mix(a[0], b[0], k), mix(a[1], b[1], k)];

// брус толщиной size: тень снизу, блик сверху
function bar(p: PixelPainter, a: Point, b: Point, size: number, [base, dark, light]: string[]) {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    nx = (-(b[1] - a[1]) / far) * (size / 2),
    ny = ((b[0] - a[0]) / far) * (size / 2);
  const slab = (from: number, to: number, color: string) =>
    p.poly(
      [
        [a[0] + nx * from, a[1] + ny * from],
        [b[0] + nx * from, b[1] + ny * from],
        [b[0] + nx * to, b[1] + ny * to],
        [a[0] + nx * to, a[1] + ny * to],
      ],
      color,
    );
  const up = ny > 0 || (ny === 0 && nx > 0) ? -1 : 1; // какая сторона смотрит вверх
  slab(-1, 1, base);
  if (size < 4) return;
  slab(-up, -up * 0.5, dark);
  p.line(a[0] + nx * up * 0.7, a[1] + ny * up * 0.7, b[0] + nx * up * 0.7, b[1] + ny * up * 0.7, light);
}
const BODY = [BLUE, DEEP, PALE],
  METAL = [STEEL, SHADE, '#ffffff'],
  RULER = [WOOD, '#b9762c', '#ffe0a0'];

function hinge(p: PixelPainter, [x, y]: Point, r = 3) {
  p.oval(x, y, r, r, AMBER);
  p.oval(x - 0.5, y - 0.5, r - 1.4, r - 1.4, YELLOW);
  p.dot(x, y, INK);
}

// нога-циркуль: синее бедро, стальная голень, игла в полу
function leg(p: PixelPainter, hip: Point, knee: Point, foot: Point, isFar: boolean) {
  bar(p, hip, knee, isFar ? 4 : 5, isFar ? [DEEP, '#12306f', BLUE] : BODY);
  const ankle = between(knee, foot, 0.84);
  bar(p, knee, ankle, isFar ? 3 : 4, isFar ? [SHADE, '#4d5a78', STEEL] : METAL);
  p.line(ankle[0], ankle[1], foot[0], foot[1], '#ffffff');
  if (!isFar) p.rect(ankle[0] - 2, ankle[1] - 1, ankle[0] + 2, ankle[1], AMBER);
  hinge(p, knee, isFar ? 2.4 : 3.2);
}

// локоть двухзвенной лапы: сгиб смотрит вверх, как у богомола
function elbowOf([sx, sy]: Point, [hx, hy]: Point, upper: number, fore: number): Point {
  const far = clamp(Math.hypot(hx - sx, hy - sy), Math.abs(upper - fore) + 1, upper + fore - 0.5),
    along = Math.atan2(hy - sy, hx - sx),
    bend = Math.acos(clamp((upper * upper + far * far - fore * fore) / (2 * upper * far), -1, 1));
  return [sx + Math.cos(along + bend) * upper, sy + Math.sin(along + bend) * upper];
}

const UPPER = 32,
  FORE = 44;

// Лапа-указка: предплечье это деревянная линейка с делениями, дальше выдвигается карандаш
function pointer(p: PixelPainter, shoulder: Point, hand: Point) {
  const elbow = elbowOf(shoulder, hand, UPPER, FORE);
  bar(p, shoulder, elbow, 7, BODY);
  const far = Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1]) || 1,
    at = (d: number) => between(elbow, hand, d / far);
  const wood = Math.max(6, far - 12);
  bar(p, at(-5), at(wood), 6, RULER);
  // шипы хватательной лапы, они же деления
  const nx = -(hand[1] - elbow[1]) / far,
    ny = (hand[0] - elbow[0]) / far;
  for (let d = 2; d < wood - 2; d += 4) {
    const [x, y] = at(d);
    p.line(x, y, x + nx * (d % 8 === 2 ? 2 : 1), y + ny * (d % 8 === 2 ? 2 : 1), '#7a4a18');
  }
  bar(p, at(wood), at(far - 5), 5, ['#e5484f', '#a3222e', '#ff9a9a']);
  bar(p, at(far - 5), at(far - 2), 3, ['#ffe6bd', '#d9b27a', '#ffffff']);
  p.line(...at(far - 2), ...hand, INK);
  hinge(p, elbow, 4);
}

// лапа с раскрытым циркулем
function compassArm(p: PixelPainter, shoulder: Point, elbow: Point, hand: Point, spread: number) {
  bar(p, shoulder, elbow, 6, BODY);
  bar(p, elbow, hand, 5, BODY);
  for (const side of [-1, 1]) {
    const tip: Point = [hand[0] - 6 + side * spread, hand[1] + 24];
    bar(p, hand, between(hand, tip, 0.8), 3, METAL);
    p.line(...between(hand, tip, 0.8), ...tip, side < 0 ? '#ffffff' : '#e5484f');
  }
  hinge(p, hand, 3.4);
  hinge(p, elbow, 3);
}

// молот для сноса: up от 0 до 1
function hammerArm(p: PixelPainter, shoulder: Point, up: number) {
  const angle = mix(Math.PI * 1.02, Math.PI * 1.62, up),
    elbow: Point = [shoulder[0] + mix(-16, 14, up), shoulder[1] + mix(8, -16, up)],
    end: Point = [elbow[0] + Math.cos(angle) * 40, elbow[1] + Math.sin(angle) * 40];
  bar(p, shoulder, elbow, 6, BODY);
  bar(p, elbow, end, 4, RULER);
  const [ax, ay] = [-Math.sin(angle), Math.cos(angle)];
  bar(p, [end[0] - ax * 10, end[1] - ay * 10], [end[0] + ax * 10, end[1] + ay * 10], 13, METAL);
  bar(p, [end[0] - ax * 11, end[1] - ay * 11], [end[0] - ax * 8, end[1] - ay * 8], 13, [
    '#e5484f',
    '#a3222e',
    '#ff9a9a',
  ]);
  hinge(p, elbow, 3.4);
}

// угольник в третьей лапе
function squareArm(p: PixelPainter, shoulder: Point, sway: number) {
  const elbow: Point = [shoulder[0] + 24, shoulder[1] + 12 + sway],
    hand: Point = [elbow[0] + 9, elbow[1] + 19];
  bar(p, shoulder, elbow, 5, BODY);
  bar(p, elbow, hand, 4, BODY);
  const [x, y] = hand;
  for (const [size, color] of [
    [0, YELLOW],
    [5, INK],
  ] as const)
    p.poly(
      [
        [x - 12 + size, y - 10 + size * 2.2],
        [x + 14 - size * 2, y + 16 - size],
        [x - 12 + size, y + 16 - size],
      ],
      color,
    );
  for (let k = 0; k < 24; k += 4) p.line(x - 10 + k, y + 16, x - 10 + k, y + 14, '#7a4a18');
  hinge(p, elbow, 2.6);
  hinge(p, hand, 2.6);
}

// Лист чертежа крылом: corners по кругу от корня, k раскрытие. На листе план дома
function wing(p: PixelPainter, corners: Point[], k: number, isFar: boolean) {
  const [root, inner, outer, low] = corners;
  const u = (a: Point, b: Point) => between(a, b, k);
  const quad = [root, inner, u(inner, outer), u(root, low)];
  const at = (x: number, y: number): Point =>
    between(between(quad[0], quad[3], x), between(quad[1], quad[2], x), y);
  p.poly(quad, isFar ? DEEP : PAPER);
  const draw = (color: string, ...points: number[][]) =>
    points.slice(1).forEach((to, i) => p.line(...at(points[i][0], points[i][1]), ...at(to[0], to[1]), color));
  const faint = isFar ? '#3467c9' : '#5b93f7',
    ink = isFar ? '#9cc2ff' : LINE;
  for (const v of [0.2, 0.4, 0.6, 0.8]) {
    draw(faint, [v, 0.03], [v, 0.97]);
    draw(faint, [0.03, v], [0.97, v]);
  }
  if (k > 0.5) {
    draw(ink, [0.15, 0.25], [0.15, 0.85], [0.85, 0.85], [0.85, 0.25], [0.55, 0.25]);
    draw(ink, [0.15, 0.25], [0.35, 0.25]);
    draw(ink, [0.5, 0.85], [0.5, 0.55], [0.3, 0.55]);
    draw(ink, [0.65, 0.5], [0.85, 0.5]);
  }
  draw(ink, [0, 0], [0, 1], [1, 1]);
  // незакрученный край: чем больше раскрыто, тем тоньше рулон
  bar(p, quad[3], quad[2], mix(9, 5, k), [LINE, '#9db8e6', '#ffffff']);
  p.oval(...quad[2], mix(4, 2.6, k), mix(4, 2.6, k), '#9db8e6');
  p.dot(...quad[2], DEEP);
}

function head(p: PixelPainter, [x, y]: Point, pose: ArchitectPose) {
  const { mood, open, time, hat, hand } = pose;
  const isAngry = mood === 'angry',
    isBlinking = mood === 'hurt' || time % 3400 < 130;
  // усы-антенны из проволоки
  const swing = Math.sin(time / 460) * 2 + (isAngry && !pose.isStill ? Math.sin(time / 40) * 2 : 0);
  for (const [side, far] of [
    [-1, 24],
    [1, 19],
  ]) {
    const mid: Point = [x + side * far * 0.7, y - 25 + swing * 0.4],
      end: Point = [x + side * (far + 3), y - 12 + swing];
    p.line(x + side * 6, y - 12, ...mid, STEEL);
    p.line(...mid, ...end, STEEL);
    p.oval(...end, 1.4, 1.4, open > 0.5 ? YELLOW : '#e5484f');
  }
  // треугольная морда
  p.poly(
    [
      [x - 20, y - 8],
      [x + 19, y - 9],
      [x + 13, y + 5],
      [x + 1, y + 18],
      [x - 6, y + 18],
      [x - 16, y + 5],
    ],
    BLUE,
  );
  p.poly(
    [
      [x + 19, y - 8],
      [x + 13, y + 5],
      [x + 1, y + 18],
      [x - 1, y + 18],
      [x + 7, y + 3],
    ],
    DEEP,
  );
  p.line(x - 13, y + 6, x - 6, y + 14, PALE);
  // разметка чертежа на лбу
  p.line(x - 2, y - 6, x - 2, y + 9, LINE);
  for (const v of [-3, 1, 5]) p.line(x - 4, y + v, x, y + v, LINE);
  // глаза: в первой фазе круглые очки, во второй лампы
  const dx = clamp((hand[0] - x) / 14, -2.6, 2.6),
    dy = clamp((hand[1] - y) / 30, -2.6, 3);
  for (const side of [-1, 1]) {
    const ex = x + side * 13,
      ey = y - 3;
    p.oval(ex, ey, 8.4, 9.2, open > 0.5 ? SHADE : '#17326e');
    if (isBlinking) {
      p.oval(ex, ey, 7, 7.8, PALE);
      p.line(ex - 6, ey + 1, ex + 6, ey + 1, INK);
      if (mood === 'hurt') p.line(ex - 5, ey - side * 3, ex + 5, ey + side * 3, INK);
      continue;
    }
    const glass = isAngry ? '#ffb09a' : open > 0.5 ? CREAM : '#f4f8ff';
    p.oval(ex, ey, 7, 7.8, glass);
    if (open > 0.5) {
      p.oval(ex + dx, ey + dy, 4.6, 5, isAngry ? '#ff5a3c' : YELLOW);
      p.oval(ex + dx, ey + dy, 2.2, 2.6, '#ffffff');
      p.line(ex - 6, ey + 6, ex + 6, ey + 6, SHADE);
    } else {
      p.oval(ex + dx, ey + dy, 3, 3.6, INK);
      p.dot(ex + dx - 1, ey + dy - 1, '#ffffff');
    }
    // веко: сердитое косит к середине, довольное прикрывает низ
    if (isAngry || mood === 'work')
      p.poly(
        [
          [ex - 9, ey - 10],
          [ex + 9, ey - 10],
          [ex + 9, ey - (side < 0 ? 1 : 6) - (isAngry ? 0 : 2)],
          [ex - 9, ey - (side < 0 ? 6 : 1) - (isAngry ? 0 : 2)],
        ],
        DEEP,
      );
    if (mood === 'glad') p.rect(ex - 7, ey + 3, ex + 7, ey + 8, BLUE);
  }
  // жвалы
  const bite = isAngry
    ? pose.isStill
      ? 2
      : Math.abs(Math.sin(time / 60)) * 3
    : mood === 'glad'
      ? 2
      : Math.sin(time / 900) * 0.7;
  p.line(x - 6, y + 18, x - 9 - bite, y + 23, STEEL);
  p.line(x + 1, y + 18, x + 4 + bite, y + 23, STEEL);
  p.line(x - 9 - bite, y + 23, x - 5, y + 25, '#ffffff');
  p.line(x + 4 + bite, y + 23, x, y + 25, '#ffffff');
  // каска
  const top = y - 10 - hat;
  for (let k = 0; k <= 16; k++) {
    const half = 17.5 * Math.sqrt(1 - (k / 17) ** 2);
    p.rect(x - half, top - k, x + half, top - k, YELLOW);
  }
  p.oval(x - 6, top - 9, 6, 3.4, CREAM);
  p.poly(
    [
      [x + 8, top - 12],
      [x + 17, top - 3],
      [x + 17, top],
      [x + 9, top],
    ],
    AMBER,
  );
  p.rect(x - 2, top - 17, x + 3, top - 1, '#ffd95c');
  p.line(x + 4, top - 16, x + 4, top - 1, AMBER);
  p.rect(x - 24, top, x + 20, top + 2, YELLOW);
  p.rect(x - 24, top + 3, x + 20, top + 3, AMBER);
  // карандаш за ухом, во второй фазе вместо него фонарь
  if (open > 0.5) {
    p.oval(x, top - 5, 5, 5, SHADE);
    p.oval(x, top - 5, 3.6, 3.6, isAngry ? '#ff7a4a' : '#fffbe0');
  } else {
    bar(p, [x + 12, top + 1], [x + 26, top - 9], 3, ['#e5484f', '#a3222e', '#ff9a9a']);
    p.line(x + 26, top - 9, x + 28, top - 11, CREAM);
  }
}

export function paintArchitect(pose: ArchitectPose) {
  const { time, open, hand, crouch, lean, strike, mood } = pose;
  const p = pixelPainter(SPRITE_W, SPRITE_H);
  const breath = Math.sin(time / 620) * 1.3,
    shake = mood === 'angry' && !pose.isStill ? Math.sin(time / 28) * 1.2 : 0;
  const hip: Point = [82 + lean * 0.3, 146 + breath * 0.4 + crouch],
    neck: Point = [60 + open * 6 + lean + shake, mix(94, 78, open) + breath + crouch * 1.4],
    chest = between(neck, hip, 0.26),
    back = between(neck, hip, 0.42);

  // дальние крылья и рулоны за спиной
  const flap = Math.sin(time / 520) * 3 * open;
  const unroll = easeInOut(portion(open, 0.25, 1));
  wing(
    p,
    [
      [back[0] + 2, back[1] - 4],
      [mix(back[0] + 16, 60, unroll), mix(back[1] - 58, 34 + flap, unroll)],
      [25, 24 + flap],
      [26, 84 + flap * 0.4],
    ],
    mix(0.06, 1, unroll),
    true,
  );

  // дальние ноги
  leg(p, hip, [66 + lean * 0.3, 138 + crouch * 1.6], [58, FLOOR - 2], true);
  leg(p, hip, [102, 136 + crouch * 1.6], [104, FLOOR - 2], true);

  // брюшко: толстый рулон чертежей
  const tail: Point = [119, 166 + breath + crouch + open * 2];
  bar(p, [hip[0] + 2, hip[1] + 2], tail, 23, [PAPER, DEEP, PALE]);
  for (const k of [0.3, 0.68]) {
    const a = between(hip, tail, k);
    bar(p, [a[0] + 5, a[1] - 10], [a[0] - 5, a[1] + 13], 3, [LINE, '#9db8e6', '#ffffff']);
  }
  p.oval(tail[0], tail[1], 7, 11, LINE);
  p.oval(tail[0], tail[1], 5, 8.6, DEEP);
  p.oval(tail[0], tail[1], 3.4, 6, LINE);
  p.oval(tail[0], tail[1], 1.8, 3.4, DEEP);

  wing(
    p,
    [
      [back[0] + 4, back[1] + 2],
      [mix(back[0] + 30, 88, unroll), mix(back[1] - 48, 38 - flap, unroll)],
      [126, 27 - flap],
      [127, 104 - flap * 0.5],
    ],
    mix(0.1, 1, unroll),
    false,
  );

  // во второй фазе из-за спины выходят ещё две лапы
  const extra = easeInOut(portion(open, 0.45, 0.95));
  if (extra > 0) {
    squareArm(p, [mix(back[0] - 20, back[0] + 2, extra), back[1] + 4], Math.sin(time / 700) * 2);
    if (strike === null)
      hammerArm(p, [chest[0] + 6, chest[1] - 2], mix(0, 1, extra) + Math.sin(time / 800) * 0.05);
  }
  if (strike !== null) hammerArm(p, chest, strike);

  // корпус: длинная грудь с разметкой
  bar(p, neck, hip, 15, BODY);
  bar(p, between(neck, hip, 0.05), between(neck, hip, 0.95), 1, [LINE, LINE, LINE]);
  for (let k = 0.12; k < 0.95; k += 0.12) {
    const [x, y] = between(neck, hip, k);
    p.line(x - 3, y + 1, x + 1, y - 1, LINE);
  }
  p.oval(...hip, 9, 8, DEEP);
  hinge(p, hip, 5);

  // ближние ноги
  leg(p, hip, [48 + lean * 0.3, 144 + crouch * 1.5], [36, FLOOR], false);
  leg(p, hip, [92, 152 + crouch * 1.5], [82, FLOOR], false);

  // шарф-рулетка и голова
  bar(p, [neck[0] - 7, neck[1] + 2], [neck[0] + 9, neck[1] + 5], 6, [YELLOW, AMBER, CREAM]);
  for (let k = -5; k < 9; k += 3) p.line(neck[0] + k, neck[1] + 1, neck[0] + k, neck[1] + 3, INK);
  head(p, [neck[0] - 2 + lean * 0.4, neck[1] - 23], pose);

  // ближние лапы
  if (strike === null || open > 0.5)
    compassArm(
      p,
      [chest[0] + 2, chest[1] + 4],
      [chest[0] - 14, chest[1] + 21 + breath],
      [chest[0] - 21, chest[1] + 7 + breath],
      mix(5, 9, open) + Math.sin(time / 500) * 1.5,
    );
  pointer(p, chest, hand);
  return p;
}
