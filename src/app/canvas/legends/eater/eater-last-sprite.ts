/** Пожиратель фигур в последней стадии: лысый, раздутый до треска, сплошная пасть и тянущиеся лапы */
import type { Point } from '../../../../domain/types';
import { type Direction, isSideways } from '../../../../domain/arena/direction';
import { pixelPainter } from '../../sprites/pixels';
import { mix, portion } from '../motion';
import {
  CLAW,
  DARK,
  type EaterPose,
  MIDDLE,
  type Paints,
  type Painter,
  SIZE,
  SPRITE_SIZE,
  paintBud,
  paintGrowth,
  shifted,
  toSide,
} from './eater-sprite';
import { sway } from './eater-stage';
import type { Brush } from '../../pixi/brush';

export const LAST_SKIN: Paints = {
  fur: '#c3a4c9',
  shade: '#7d5a94',
  light: '#f0dcf0',
  belly: '#f0dcf0',
  bellyShade: '#a987b5',
};
const LIP = '#ff4668';

// Глаза пасть вытеснила на край; middle и half: где вдоль бока середина пасти и насколько она раскрывается
interface Face {
  eyes: Point;
  middle: number;
  half: number;
  hands: [Point, Point]; // лапы тянутся туда же, куда пасть
}
const FACES: Record<Direction | 'shut', Face> = {
  shut: {
    eyes: [MIDDLE, 13],
    middle: MIDDLE,
    half: 21,
    hands: [
      [0, 34],
      [44, 34],
    ],
  },
  up: {
    eyes: [MIDDLE, 37],
    middle: MIDDLE,
    half: 21,
    hands: [
      [-5, 5],
      [49, 5],
    ],
  },
  left: {
    eyes: [30, 8],
    middle: 28,
    half: 16,
    hands: [
      [-5, 8],
      [-5, 45],
    ],
  },
  right: {
    eyes: [14, 8],
    middle: 28,
    half: 16,
    hands: [
      [49, 45],
      [49, 8],
    ],
  },
  down: {
    eyes: [MIDDLE, 9],
    middle: MIDDLE,
    half: 21,
    hands: [
      [-4, 44],
      [48, 44],
    ],
  },
};
const between = (from: Point, to: Point, k: number): Point => [
  mix(from[0], to[0], k),
  mix(from[1], to[1], k),
];

export function paintLastEater(c: Brush, pose: EaterPose) {
  const p = shifted(pixelPainter(SPRITE_SIZE, SPRITE_SIZE)),
    { shut } = FACES,
    face = FACES[pose.side],
    k = portion(pose.open, 0, 0.45);
  for (const growth of pose.growths) {
    const isLast = growth === pose.growths[pose.growths.length - 1];
    paintGrowth(p, growth, isLast ? pose.growing : 1, LAST_SKIN, pose);
  }
  if (pose.bud) paintBud(p, pose.bud, pose.time);
  paintFeet(p);
  paintHorns(p, pose);
  paintSkin(p, pose);
  paintLumps(p, pose);
  paintSeams(p, pose);
  if (pose.gulp !== null) paintGulp(p, pose, face);
  if (pose.open > 0.06) paintHugeMaw(p, pose, face);
  else paintClenched(p, pose);
  paintMadEyes(p, pose, between(shut.eyes, face.eyes, k));
  face.hands.forEach((hand, i) => paintArm(p, pose, i ? 1 : -1, between(shut.hands[i], hand, k)));
  p.paint(c);
}

// ---------- тело ----------
function paintSkin(p: Painter, { time, belly, cheeks }: EaterPose) {
  const { fur, shade, light } = LAST_SKIN,
    beat = sway(time / 210);
  // проглоченное выпирает углами: силуэт уже не круглый
  for (const [x, y, wide, high, side] of [
    [-2, 9, 5, 9, -1],
    [42, 25, 5, 10, 1],
    [27, 0, 9, 5, 0],
    [-1, 31, 5, 7, -1],
  ]) {
    const out = side * Math.round(1 + beat * 0.8 + belly * 0.7);
    p.rect(x + out, y, x + out + wide - 1, y + high - 1, shade);
    p.rect(x + out, y, x + out + wide - 2, y + high - 2, fur);
    p.rect(x + out, y, x + out + wide - 3, y, light);
  }
  for (let y = 2; y < SIZE; y++)
    for (let x = -4; x < SIZE + 4; x++) {
      const down = (y - 23) / 21.4,
        across = (x - MIDDLE) / (21.4 * (1 + belly * 0.04 + cheeks * 0.05 * (1 - Math.abs(down)))),
        round = across ** 4 + down ** 4;
      if (round > 1) continue;
      const lit = -across * 0.6 - down * 0.8;
      p.dot(x, y, lit > 0.72 && round > 0.2 ? light : lit < -0.6 && round > 0.25 ? shade : fur);
    }
  // натянутая кожа блестит
  p.rect(6, 6, 13, 7, '#fff7ff');
  p.rect(5, 8, 6, 12, '#fff7ff');
}

const SHAPES_INSIDE: { cells: Point[]; x: number; y: number }[] = [
  {
    cells: [
      [0, 1],
      [1, 1],
      [1, 0],
      [2, 0],
    ],
    x: 3,
    y: 29,
  },
  {
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [1, 1],
    ],
    x: 27,
    y: 32,
  },
  {
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
    ],
    x: 31,
    y: 6,
  },
];
const LUMP = 5;
// фигуры проступают сквозь кожу
function paintLumps(p: Painter, { time, belly }: EaterPose) {
  const { shade, light } = LAST_SKIN;
  SHAPES_INSIDE.forEach(({ cells, x, y }, i) => {
    const lift = Math.round(Math.max(0, sway(time / 330 + i * 2)) + belly * 0.5);
    for (const [cx, cy] of cells) {
      const [left, top] = [x + cx * LUMP, y + cy * LUMP - lift];
      p.rect(left, top, left + LUMP - 1, top + LUMP - 1, shade);
      p.rect(left, top, left + LUMP - 2, top + LUMP - 2, '#d8bcdc');
      p.rect(left, top, left + LUMP - 2, top, light);
    }
  });
}

// швы держатся на честном слове: в разрывах светится то, что внутри
function paintSeams(p: Painter, { belly, mood, time, open, side }: EaterPose) {
  const strain = Math.max(0, belly) + (mood === 'pain' || mood === 'stunned' ? 0.8 : 0);
  for (const [from, to, tear] of [
    [[MIDDLE, 2], [MIDDLE + 1, 44], 0.86],
    [[1, 25], [16, 44], 0.45],
    [[43, 21], [27, 2], 0.4],
  ] as [Point, Point, number][]) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
      [nx, ny] = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long];
    p.line(from[0], from[1], to[0], to[1], '#5b3a6e');
    for (let d = 3; d < long; d += 4) {
      const [x, y] = between(from, to, d / long);
      p.line(x - nx * 2, y - ny * 2, x + nx * 2, y + ny * 2, DARK);
    }
    // между глазами под пастью разрыв похож на нос: там его не рисуем
    if (from[0] === MIDDLE && side === 'up' && open > 0.3) continue;
    const [x, y] = between(from, to, tear),
      wide = 1.2 + strain * 1.5 + sway(time / 160) * 0.3;
    p.oval(x, y, wide + 1, wide + 1.6, '#8e1f3c');
    p.oval(x, y, wide, wide + 0.6, '#ff8a3c');
    p.oval(x, y, wide * 0.5, wide * 0.6, '#ffe49a');
  }
}

function paintFeet(p: Painter) {
  const { shade, fur } = LAST_SKIN;
  for (const s of [-1, 1]) {
    const x = MIDDLE + s * 15;
    p.oval(x, 43, 5, 2.4, shade);
    p.oval(x, 42, 4, 1.6, fur);
    for (const k of [-3, 0, 3]) p.rect(x + k, 44, x + k + 1, 44, CLAW);
  }
}

// один рожок сломан, на другом висит клочок салфетки
function paintHorns(p: Painter, { side, open }: EaterPose) {
  const spread = side === 'up' ? open * 3 : 0;
  p.poly(
    [
      [3 - spread, 9],
      [0 - spread, 0],
      [10 - spread, 7],
    ],
    '#f2c14e',
  );
  const x = -4 - spread;
  p.rect(x, 1, x + 6, 6, '#fbf4ea');
  for (let i = 0; i < 6; i++)
    p.rect(
      x + (i % 2) * 2 + (i > 2 ? 2 : 0),
      1 + (i % 3) * 2,
      x + (i % 2) * 2 + 1,
      2 + (i % 3) * 2,
      '#e4475c',
    );
  p.rect(36 + spread, 3, 41 + spread, 9, '#d99a2b');
  p.line(36 + spread, 3, 38 + spread, 5, CLAW);
  p.line(38 + spread, 5, 41 + spread, 3, CLAW);
}

function paintArm(p: Painter, { paws, mood, time, side, open }: EaterPose, s: -1 | 1, [toX, toY]: Point) {
  const { shade, fur, light } = LAST_SKIN,
    isUp = paws === s,
    grab = sway(time / 170 + s) * 1.6,
    [x, y] = mood === 'stunned' ? [MIDDLE + s * 21, 21] : isUp ? [toX, toY - 9] : [toX, toY + grab],
    // пасть вбок: обе лапы растут с её стороны, сверху и снизу от губ, иначе одна легла бы поперёк рта
    from: Point =
      isSideways(side) && open > 0.3
        ? [toX < MIDDLE ? 5 : 39, s < 0 === toX < MIDDLE ? 14 : 41]
        : [MIDDLE + s * 19, 29];
  // тонкая рука в два пикселя
  p.line(from[0], from[1], x, y, shade);
  p.line(from[0], from[1] - 1, x, y - 1, fur);
  p.oval(x, y, 3, 2.6, shade);
  p.oval(x, y - 0.5, 2.4, 1.8, fur);
  p.dot(x - 1, y - 2, light);
  // пальцы хватают воздух
  const [dx, dy] = [x - from[0], y - from[1]],
    far = Math.hypot(dx, dy) || 1;
  for (const k of [-2.4, 0, 2.4]) {
    const [bx, by] = [x + (dx / far) * 2 - (dy / far) * k, y + (dy / far) * 2 + (dx / far) * k];
    p.line(bx, by, bx + (dx / far) * 3 + grab * 0.3, by + (dy / far) * 3, CLAW);
  }
}

// ---------- пасть ----------
function paintHugeMaw(p: Painter, pose: EaterPose, { middle, half: widest }: Face) {
  const { side, open, food, time } = pose,
    depth = 6 + open * 22,
    half = widest * (0.45 + open * 0.55);
  const put = (u: number, v: number, color: string) => {
    const [x, y] = toSide(side, u, v);
    p.dot(x, y, color);
  };
  const inside = (u: number, v: number, extra = 0) =>
    Math.abs((u - middle) / (half + extra)) ** 3.4 + (Math.max(0, v) / (depth + extra)) ** 2.4;
  for (let v = -3; v < depth + 4; v++)
    for (let u = Math.floor(middle - half - 4); u <= middle + half + 4; u++) {
      const isHole = inside(u, v) <= 1,
        isLip = inside(u, v, 2.2) <= 1;
      if (v < 0 && (isHole || !isLip)) continue;
      if (isHole) {
        const deep = v / depth;
        put(u, v, deep > 0.72 ? '#16040c' : deep > 0.42 ? '#4a0a22' : deep > 0.2 ? '#7a1230' : '#a31d3f');
      } else if (isLip) put(u, v, inside(u, v, 1.1) <= 1 ? '#8e1f3c' : LIP);
    }
  // то, что застряло в горле, видно сквозь пасть
  if (food && open > 0.5) {
    const wide = Math.max(...food.cells.map(cell => cell[0])) + 1;
    for (const [i, j] of food.cells) {
      const u = middle - (wide * 3) / 2 + i * 3,
        v = depth * 0.8 - j * 3;
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) put(u + a, v - b, food.color);
    }
  }
  paintTeeth(put, middle, half, depth, open);
  paintLongTongue(put, pose, middle, depth, time);
}

// частокол по всей кромке, через один короче; пары зубов уже нет
const TEETH = [-0.96, -0.8, -0.62, -0.42, -0.2, 0.02, 0.24, 0.46, 0.66, 0.84, 0.97];
const LOST_TEETH = [3, 8];
function paintTeeth(
  put: (u: number, v: number, color: string) => void,
  middle: number,
  half: number,
  depth: number,
  open: number,
) {
  TEETH.forEach((spot, i) => {
    if (LOST_TEETH.includes(i)) return;
    const u = middle + spot * half,
      rim = depth * Math.max(0, 1 - Math.abs(spot) ** 3.4) ** (1 / 2.4),
      isEdge = Math.abs(spot) > 0.9,
      size = (isEdge ? 9 : i % 2 ? 7 : 4.5) * (0.45 + open * 0.55);
    for (let k = 0; k <= size; k++) {
      const wide = 1.9 * (1 - k / size);
      for (let w = -wide; w <= wide; w++)
        if (isEdge) put(u - Math.sign(spot) * (k - 1), 3 + w + k * 0.35, CLAW);
        else put(u + w - spot * k * 0.4, rim - k, k < 1.5 ? '#e0b878' : CLAW);
    }
  });
}

// язык вывалился далеко за край и мотается
function paintLongTongue(
  put: (u: number, v: number, color: string) => void,
  { open, tongue, lick }: EaterPose,
  middle: number,
  depth: number,
  time: number,
) {
  const root = depth * 0.66,
    tip = mix(depth * 0.4, -15, tongue),
    wide = 3 + open * 2;
  for (let v = root; v >= tip; v -= 0.5) {
    const k = (root - v) / (root - tip),
      bend = lick * k * 10 + sway(time / 190 + k * 4) * k * 2.4,
      half = wide * (1 - k * 0.35) * Math.sqrt(Math.max(0.05, 1 - k ** 6));
    for (let w = -half; w <= half; w += 0.5)
      put(
        middle + bend + w,
        v,
        Math.abs(w) < 0.6 && k < 0.85 ? '#b3224a' : w < -half * 0.4 ? '#ff9db1' : LIP,
      );
  }
}

// стиснул зубы: пасть и закрытая занимает всю ширину
function paintClenched(p: Painter, { cheeks, time, tongue, lick, mood }: EaterPose) {
  const jaw = cheeks ? sway(time / 40) * 1.4 : 0,
    top = 22,
    low = 32 + jaw,
    isSmile = mood === 'happy' ? 2 : 0;
  const bend = (x: number) => (Math.abs(x - MIDDLE) / 19) ** 2 * -isSmile;
  for (let x = 3; x <= 41; x++) {
    const lift = bend(x),
      edge = Math.max(0, Math.abs(x - MIDDLE) - 16);
    p.rect(x, top - 1 + lift + edge, x, low + 1 + lift - edge, LIP);
    p.rect(x, top + 1 + lift + edge, x, low - 1 + lift - edge, '#3a0a1c');
  }
  for (let i = 0; i < 9; i++) {
    const x = 6 + i * 4,
      lift = bend(x),
      isGone = i === 6;
    if (!isGone) p.poly([[x - 2, top + 1 + lift], [x + 2, top + 1 + lift], [x, top + 7 + lift]], CLAW); // prettier-ignore
    if (i < 8) p.poly([[x, low - 1 + lift], [x + 4, low - 1 + lift], [x + 2, low - 6 + lift]], '#f1dcb0'); // prettier-ignore
  }
  if (tongue <= 0) return;
  const x = MIDDLE + lick * 12;
  p.oval(x, low + 1 + tongue * 3, 4, 2.5 + tongue * 4, '#b3224a');
  p.oval(x, low + tongue * 3, 3.2, 1.8 + tongue * 3.6, LIP);
}

function paintGulp(p: Painter, { gulp, side }: EaterPose, { middle }: Face) {
  const from = toSide(side, middle, 10),
    [x, y] = between(from, [MIDDLE, 38], gulp!),
    { shade, light, fur } = LAST_SKIN;
  // кусок не прожёван: ползёт углами
  p.rect(x - 7, y - 5, x + 7, y + 5, shade);
  p.rect(x - 7, y - 5, x + 6, y + 4, fur);
  p.rect(x - 7, y - 5, x + 6, y - 4, light);
  p.rect(x - 7, y - 5, x - 6, y + 4, light);
}

// ---------- глаза ----------
function paintMadEyes(p: Painter, { mood, gaze, time, isBlinking, open, side }: EaterPose, [x, y]: Point) {
  const { shade, fur } = LAST_SKIN,
    isTight = open > 0.3 && side !== 'down';
  for (const s of [-1, 1]) {
    // один выкатился, другой прищурен; оба дёргаются
    const r = (s < 0 ? 6.4 : 4.4) - (isTight ? 0.6 : 0),
      ex = x + s * 7.4 + sway(time / 53 + s) * 0.5,
      ey = y - (s < 0 ? 0.5 : 0) + sway(time / 47 + s * 2) * 0.4;
    p.oval(ex, ey + 1.5, r + 1, r + 1, '#5b3a6e');
    p.oval(ex, ey, r + 0.8, r + 0.8, shade);
    if (isBlinking) {
      p.oval(ex, ey, r, r, fur);
      p.rect(ex - r + 1, ey, ex + r - 1, ey, DARK);
      continue;
    }
    p.oval(ex, ey, r, r, '#fff1d0');
    // лопнувшие сосуды
    for (const [vx, vy] of [
      [s, 0.3],
      [s * 0.6, -0.8],
      [-s * 0.7, 0.7],
    ])
      p.line(ex + vx * r, ey + vy * r, ex + vx * r * 0.45, ey + vy * r * 0.35, '#e0364f');
    if (mood === 'stunned') {
      p.line(ex - 3, ey - 3, ex + 3, ey + 3, DARK);
      p.line(ex - 3, ey + 3, ex + 3, ey - 3, DARK);
      continue;
    }
    const small = mood === 'greedy' ? 2.2 : mood === 'pain' ? 0.6 : isTight ? 1.7 : 1.3,
      reach = r - small - 1.2,
      [px, py] = [ex + gaze[0] * reach, ey + gaze[1] * reach * (isTight && side === 'up' ? 0.5 : 1)];
    if (!isTight) p.oval(px, py, small + 0.8, small + 0.8, '#ffb03a');
    p.oval(px, py, small, small, DARK);
    p.dot(px - 1, py - 1, '#ffffff');
    if (mood === 'happy' || mood === 'disgust') p.rect(ex - r, ey - r, ex + r, ey - r * 0.25, fur);
    if (mood === 'angry') p.line(ex + s * (r + 1), ey - r - 1, ex - s * r, ey - r * 0.3, DARK);
  }
}
