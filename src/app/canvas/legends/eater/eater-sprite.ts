/** Пожиратель фигур: рисунок по пикселям в любой позе */
import type { Point } from '../../../../domain/types';
import type { Direction } from '../../../../domain/arena/direction';
import { pixelPainter } from '../../sprites/pixels';
import { mix, portion } from '../motion';
import type { Brush } from '../../pixi/brush';

export type EaterMood = 'calm' | 'greedy' | 'angry' | 'disgust' | 'pain' | 'happy' | 'stunned';

export interface EaterPose {
  time: number;
  sick: number; // 0 мохнатый и бодрый, 1 раздулся и позеленел
  side: Direction; // куда смотрит пасть
  open: number; // 0 закрыта, 1 распахнута
  tongue: number; // насколько высунут язык
  lick: number; // где кончик языка: −1…1
  gaze: Point; // куда смотрят глаза, −1…1
  mood: EaterMood;
  isBlinking: boolean;
  cheeks: number; // набитые щёки
  gulp: number | null; // бугор на пути от пасти к животу
  belly: number; // живот вздулся: урчание
  paws: number; // −1 колотит левой, 1 правой, 0 спокойны
  food: { cells: Point[]; color: string } | null; // силуэт в животе
  growths: Point[];
  growing: number; // последний нарост: от 0 до 1
  bud: Point | null;
  isLast: boolean; // последняя стадия: другой рисунок, см. eater-last-sprite
}

// тело 45 на 45 пикселей: 15 на клетку, на холсте вдвое крупнее; вокруг место для наростов и языка
export const CELL_PIXELS = 15;
export const SIZE = 45;
const MARGIN = 20;
export const SPRITE_SIZE = SIZE + 2 * MARGIN;
export const MIDDLE = 22;

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const blend = (a: string, b: string, k: number) => {
  const to = channels(b);
  return `#${channels(a)
    .map((v, i) =>
      Math.round(mix(v, to[i], k))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};

// два облика: малиновый мех и болезненная зелень
const LOOKS = {
  fur: ['#a8447a', '#7f9c43'],
  shade: ['#6f2752', '#4d6529'],
  light: ['#d9709f', '#b3cd64'],
  belly: ['#f3c79b', '#dfe6a0'],
  bellyShade: ['#d39a72', '#a9b765'],
};
export type Paints = Record<keyof typeof LOOKS, string>;
const palettes = new Map<number, Paints>();
function paintsFor(sick: number): Paints {
  const step = Math.round(sick * 20);
  if (!palettes.has(step))
    palettes.set(
      step,
      Object.fromEntries(
        Object.entries(LOOKS).map(([name, [a, b]]) => [name, blend(a, b, step / 20)]),
      ) as Paints,
    );
  return palettes.get(step)!;
}
export const DARK = '#2a0f1f';
export const CLAW = '#fff3d6';

// от края пасти в глубину: u вдоль бока, v внутрь тела
export const toSide = (side: Direction, u: number, v: number): Point => {
  if (side === 'up') return [u, v + 3];
  if (side === 'down') return [u, SIZE - 1 - v];
  return side === 'left' ? [v, u] : [SIZE - 1 - v, u];
};
// где глаза, живот и середина пасти, когда она раскрыта в эту сторону
const FACES: Record<Direction | 'shut', { eyes: Point; belly: Point; mouth: number }> = {
  shut: { eyes: [MIDDLE, 15], belly: [MIDDLE, 35], mouth: MIDDLE },
  up: { eyes: [MIDDLE, 26], belly: [MIDDLE, 38], mouth: MIDDLE },
  left: { eyes: [29, 12], belly: [30, 35], mouth: 25 },
  right: { eyes: [15, 12], belly: [14, 35], mouth: 25 },
  down: { eyes: [MIDDLE, 11], belly: [MIDDLE, 22], mouth: MIDDLE },
};

export function paintEater(c: Brush, pose: EaterPose) {
  const p = shifted(pixelPainter(SPRITE_SIZE, SPRITE_SIZE)),
    colors = paintsFor(pose.sick),
    face = FACES[pose.side],
    shift = portion(pose.open, 0, 0.5),
    at = (from: Point, to: Point): Point => [mix(from[0], to[0], shift), mix(from[1], to[1], shift)];
  for (const growth of pose.growths) {
    const isLast = growth === pose.growths[pose.growths.length - 1];
    paintGrowth(p, growth, isLast ? pose.growing : 1, colors, pose);
  }
  if (pose.bud) paintBud(p, pose.bud, pose.time);
  paintFeet(p, colors, pose);
  paintHorns(p, pose);
  paintBody(p, colors, pose);
  paintBelly(p, colors, pose, at(FACES.shut.belly, face.belly));
  if (pose.sick < 0.6) paintBib(p, at(FACES.shut.belly, face.belly), pose);
  if (pose.gulp !== null) paintGulp(p, colors, pose, face.belly);
  paintFood(p, pose, at(FACES.shut.belly, face.belly));
  if (pose.open > 0.06) paintMaw(p, pose, face.mouth);
  else paintLips(p, pose);
  paintEyes(p, colors, pose, at(FACES.shut.eyes, face.eyes));
  paintPaws(p, colors, pose);
  p.paint(c);
}

// рисовать в координатах тела, не думая о полях вокруг
export function shifted(p: ReturnType<typeof pixelPainter>) {
  return {
    dot: (x: number, y: number, color: string) => p.dot(x + MARGIN, y + MARGIN, color),
    rect: (x0: number, y0: number, x1: number, y1: number, color: string) =>
      p.rect(x0 + MARGIN, y0 + MARGIN, x1 + MARGIN, y1 + MARGIN, color),
    oval: (x: number, y: number, rx: number, ry: number, color: string) =>
      p.oval(x + MARGIN, y + MARGIN, rx, ry, color),
    line: (x0: number, y0: number, x1: number, y1: number, color: string) =>
      p.line(x0 + MARGIN, y0 + MARGIN, x1 + MARGIN, y1 + MARGIN, color),
    poly: (points: number[][], color: string) =>
      p.poly(
        points.map(([x, y]) => [x + MARGIN, y + MARGIN]),
        color,
      ),
    paint: (c: Brush) => p.paint(c),
  };
}
export type Painter = ReturnType<typeof shifted>;

// ---------- тело ----------
function paintBody(p: Painter, { fur, shade, light }: Paints, { sick, time, cheeks, belly }: EaterPose) {
  const breath = Math.sin(time / 480);
  for (let y = 2; y < SIZE + 1; y++)
    for (let x = -4; x < SIZE + 4; x++) {
      const down = (y - 24) / 21,
        // больной похож на грушу: голова уже, живот шире
        pear = sick * (0.13 * down + 0.02) + cheeks * 0.07 * Math.max(0, 1 - Math.abs(down + 0.15) * 2.5),
        half = 21.2 * (1 + pear + belly * 0.05 * Math.max(0, down)),
        across = (x - MIDDLE) / half,
        round = Math.abs(across) ** 3 + Math.abs(down) ** 3.2,
        angle = Math.atan2(down, across),
        // клочья меха по краю: у больного их почти не осталось
        tuft = (Math.sin(angle * 23 + breath * 0.5) + Math.sin(angle * 41 + 1)) * 0.055 * (1 - sick * 0.65);
      if (round > 0.98 + tuft) continue;
      const light2 = -across * 0.55 - down * 0.8;
      let color = light2 > 0.62 && round > 0.35 ? light : light2 < -0.55 && round > 0.42 ? shade : fur;
      // отдельные волоски
      const hair = (x * 7 + y * 13 + ((x * y) % 5) * 3) % 29;
      if (hair === 0) color = shade;
      else if (hair === 9 && down < 0.4) color = light;
      p.dot(x, y, color);
    }
  if (sick > 0.4) {
    // последние клочки прежнего меха и бородавки
    for (const [x, y] of [
      [8, 9],
      [35, 8],
      [39, 24],
    ]) {
      p.poly(
        [
          [x - 3, y + 2],
          [x, y - 3],
          [x + 1, y],
          [x + 3, y - 2],
          [x + 3, y + 2],
        ],
        LOOKS.fur[0],
      );
    }
    for (const [x, y] of [
      [5, 25],
      [38, 16],
      [9, 17],
    ]) {
      p.oval(x, y, 1.4, 1.2, light);
      p.dot(x - 1, y - 1, '#e9f5a8');
    }
  }
}

function paintHorns(p: Painter, { side, open, sick, mood }: EaterPose) {
  // раскрытая вверх пасть раздвигает рожки; у больного они обвисли
  const spread = side === 'up' ? open * 4 : 0,
    droop = sick * 2 + (mood === 'pain' || mood === 'stunned' ? 1 : 0);
  for (const s of [-1, 1]) {
    const x = MIDDLE + s * (14 + spread);
    p.poly(
      [
        [x - 3.5, 9],
        [x + s * (2 + droop), 0.5 + droop * 1.5],
        [x + 3.5, 9],
      ],
      '#f2c14e',
    );
    p.line(x + s * (2 + droop), 1 + droop * 1.5, x + s * 2, 7, '#b97f22');
  }
}

function paintFeet(p: Painter, { fur, shade }: Paints, { sick }: EaterPose) {
  for (const s of [-1, 1]) {
    const x = MIDDLE + s * (11 + sick * 3);
    p.oval(x, 43, 6, 2.6, shade);
    p.oval(x, 42, 5, 2, fur);
    for (const k of [-3, 0, 3]) p.rect(x + k, 44, x + k + 1, 44, CLAW);
  }
}

function paintPaws(p: Painter, { fur, shade, light }: Paints, { paws, side, open, mood, sick }: EaterPose) {
  for (const s of [-1, 1]) {
    // пасть вбок открыта на месте лапы: эту лапу прижимает ниже
    const isBusy = open > 0.2 && side === (s < 0 ? 'left' : 'right'),
      isUp = paws === s,
      isPushing = mood === 'stunned',
      x = MIDDLE + s * (isPushing ? 20 : 17 + sick * 2),
      y = isBusy ? 40 : isPushing ? 22 : isUp ? 20 : 33;
    p.oval(x, y, 4.6, 3.8, shade);
    p.oval(x, y - 0.6, 4, 3, fur);
    p.oval(x - 1, y - 2, 1.6, 0.8, light);
    for (const k of [-3, 0, 3]) p.rect(x + k, y + 3, x + k, y + 4, CLAW);
  }
}

// ---------- живот ----------
function paintBelly(p: Painter, { belly: skin, bellyShade }: Paints, pose: EaterPose, [x, y]: Point) {
  const { sick, belly, time } = pose,
    rx = 11 + sick * 5 + belly * 2,
    ry = Math.min(SIZE - 2 - y, 7 + sick * 4 + belly * 1.5);
  p.oval(x, y, rx, ry, bellyShade);
  p.oval(x, y - 1, rx - 1, ry - 1, skin);
  p.oval(x - rx * 0.4, y - ry * 0.55, rx * 0.3, 0.9, '#fff7dc');
  if (sick < 0.5) return;
  // вены и пупок
  p.line(x - rx + 2, y + 1, x - rx + 6, y + 3, '#8a6fa8');
  p.line(x - rx + 6, y + 3, x - rx + 5, y + 5, '#8a6fa8');
  p.line(x + rx - 2, y - 2, x + rx - 6, y + 1, '#8a6fa8');
  p.dot(x, y + ry - 2, '#6f7a35');
  p.dot(x + 1, y + ry - 2, '#6f7a35');
  // пузыри внутри
  for (let i = 0; i < 3; i++) {
    const k = (time / 1400 + i / 3) % 1;
    p.dot(x + Math.sin(k * 7 + i * 2) * 3 + (i - 1) * 6, y + ry * (0.7 - k * 1.4), '#fbffd0');
  }
}

// салфетка обжоры: в клетку, с пятном
function paintBib(p: Painter, [x, y]: Point, { gulp }: EaterPose) {
  if (gulp !== null && gulp > 0.7) return;
  const top = y - 7;
  p.poly(
    [
      [x - 9, top],
      [x + 9, top],
      [x + 6, top + 8],
      [x, top + 11],
      [x - 6, top + 8],
    ],
    '#fbf4ea',
  );
  for (let j = 0; j < 9; j += 2)
    for (let i = -7 + (j % 4 ? 2 : 0); i < 8; i += 4)
      if (Math.abs(i) < 9 - j * 0.45) p.rect(x + i, top + j, x + i + 1, top + j + 1, '#e4475c');
  p.line(x - 9, top, x + 9, top, '#c22f49');
}

function paintFood(p: Painter, { food, sick, time }: EaterPose, [x, y]: Point) {
  if (!food) return;
  const px = sick > 0.5 ? 4 : 3,
    wide = Math.max(...food.cells.map(cell => cell[0])) + 1,
    high = Math.max(...food.cells.map(cell => cell[1])) + 1,
    left = Math.round(x - (wide * px) / 2 + Math.sin(time / 500) * 1.2),
    top = Math.round(y - (high * px) / 2 + Math.cos(time / 620));
  for (const [i, j] of food.cells) {
    const [x0, y0] = [left + i * px, top + j * px];
    p.rect(x0, y0, x0 + px - 1, y0 + px - 1, blend(food.color, '#3a2433', 0.35));
    p.rect(x0, y0, x0 + px - 2, y0 + px - 2, food.color);
  }
}

function paintGulp(p: Painter, { light, fur }: Paints, { gulp, side }: EaterPose, belly: Point) {
  const from = toSide(side, FACES[side].mouth, 8),
    k = gulp!,
    [x, y] = [mix(from[0], belly[0], k), mix(from[1], belly[1], k)];
  p.oval(x, y, 9 - k * 2, 5.5, fur);
  p.oval(x, y - 1, 7 - k * 2, 3.6, light);
}

// ---------- пасть ----------
function paintMaw(p: Painter, { side, open, tongue, lick, sick, time }: EaterPose, middle: number) {
  const depth = 5 + open * 16,
    half = 9 + open * 9;
  const put = (u: number, v: number, color: string) => {
    const [x, y] = toSide(side, u, v);
    p.dot(x, y, color);
  };
  const inside = (u: number, v: number, extra = 0) =>
    Math.abs((u - middle) / (half + extra)) ** 2.4 + (Math.max(0, v) / (depth + extra)) ** 2;
  for (let v = -2; v < depth + 4; v++)
    for (let u = middle - half - 4; u <= middle + half + 4; u++) {
      const isLip = inside(u, v, 2.4) <= 1,
        isHole = inside(u, v) <= 1;
      // губы у самого края выступают наружу
      if (v < 0 && (isHole || !isLip)) continue;
      if (isHole) put(u, v, v > depth * 0.62 ? '#1d0712' : v > depth * 0.3 ? '#45101f' : '#6b1a2c');
      else if (isLip) put(u, v, inside(u, v, 1.2) <= 1 ? '#7a1f3a' : sick > 0.5 ? '#9fae4c' : '#ef7f9b');
    }
  paintTongue(put, { open, tongue, lick, time, sick }, middle, depth);
  // зубы по кромке смотрят внутрь: у самого края клыки
  for (const [spot, long] of [
    [-0.93, 7],
    [-0.62, 4],
    [-0.27, 5],
    [0.08, 3],
    [0.4, 5],
    [0.7, 4],
    [0.93, 7],
  ]) {
    const isMissing = sick > 0.5 && spot === 0.4;
    if (isMissing) continue;
    const u = middle + spot * half,
      rim = depth * Math.sqrt(Math.max(0, 1 - Math.abs(spot) ** 2.4)),
      isFang = long > 6,
      size = long * (0.45 + open * 0.55);
    for (let k = 0; k <= size; k++) {
      const wide = Math.max(0, 1.7 * (1 - k / size));
      for (let w = -wide; w <= wide; w++)
        if (isFang) put(u - Math.sign(spot) * (k - 1), 2 + w + k * 0.2, CLAW);
        else put(u + w - spot * k * 0.5, rim - k, k < 1 ? '#e8cfa0' : CLAW);
    }
  }
}

function paintTongue(
  put: (u: number, v: number, color: string) => void,
  { open, tongue, lick, time, sick }: Pick<EaterPose, 'open' | 'tongue' | 'lick' | 'time' | 'sick'>,
  middle: number,
  depth: number,
) {
  const root = depth * 0.72,
    tip = mix(depth * 0.45, -7, tongue),
    wide = 3 + open * 2.6;
  for (let v = root; v >= tip; v -= 0.5) {
    const k = (root - v) / (root - tip),
      bend = lick * k * 9 + Math.sin(time / 260 + k * 3) * k * 1.2,
      half = wide * Math.sqrt(Math.max(0.05, 1 - k ** 4));
    for (let w = -half; w <= half; w += 0.5)
      put(
        middle + bend + w,
        v,
        Math.abs(w) < 0.6 && k < 0.8 ? '#c93f63' : w < -half * 0.4 ? '#ff9db1' : '#f0688a',
      );
  }
  if (sick > 0.5 && tongue > 0.3) put(middle + lick * 9 + 2, tip - 1, '#c7ef6a');
}

// закрытая пасть: кривая улыбка с торчащими клыками; щёки жуют
function paintLips(p: Painter, { mood, cheeks, time, sick, tongue, lick }: EaterPose) {
  const y = 24,
    half = 11 - cheeks * 4,
    curve = mood === 'happy' || mood === 'calm' || mood === 'greedy' ? 2.5 : -2,
    chew = cheeks ? Math.sin(time / 45) * 1.2 : 0;
  for (let u = -half; u <= half; u += 0.5) {
    const v = y + curve * (1 - (u / half) ** 2) + chew;
    p.dot(MIDDLE + u, v, DARK);
    p.dot(MIDDLE + u, v + 1, u % 3 ? '#6b1a2c' : DARK);
  }
  for (const s of [-1, 1]) {
    const x = MIDDLE + s * half * 0.62,
      v = y + curve * 0.6 + chew;
    p.poly(
      [
        [x - 1.5, v],
        [x + 1.5, v],
        [x, v - 4],
      ],
      CLAW,
    );
    if (cheeks) {
      p.oval(
        MIDDLE + s * 15,
        y + 1 + chew * s,
        4 * cheeks + 1,
        3.4 * cheeks + 1,
        sick > 0.5 ? '#b3cd64' : '#f08bb0',
      );
      p.oval(MIDDLE + s * 15 - 1, y - 1 + chew * s, 1.4, 0.8, '#ffe1ea');
    }
  }
  if (tongue <= 0) return;
  // облизывается: язык ходит по губе
  const x = MIDDLE + lick * 9;
  p.oval(x, y + 2 - Math.abs(lick) * 1.5, 3.4, 2 + tongue * 2.5, '#c93f63');
  p.oval(x, y + 1.6 - Math.abs(lick) * 1.5, 2.6, 1.4 + tongue * 2.2, '#ff8aa3');
}

// ---------- глаза ----------
function paintEyes(p: Painter, { fur, shade }: Paints, pose: EaterPose, [x, y]: Point) {
  const { mood, sick, isBlinking, time, side, open } = pose,
    isWide = mood === 'greedy' || mood === 'pain',
    // над глазами распахнутая пасть: они меньше, и зрачки не прячутся под губу
    isUnderMaw = side === 'up' && open > 0.3,
    gaze: Point = [pose.gaze[0], isUnderMaw ? Math.max(-0.35, pose.gaze[1]) : pose.gaze[1]];
  for (const s of [-1, 1]) {
    // у больного глаза разного размера, под ними мешки
    const r = 5 + (isUnderMaw ? -0.3 : isWide ? 0.8 : 0) + (sick > 0.5 ? s * 0.8 : 0),
      ex = x + s * 7.2,
      ey = y - (sick > 0.5 ? s * 0.6 : 0);
    if (sick > 0.5) p.oval(ex, ey + 2, r, r, '#76568a');
    p.oval(ex, ey, r + 0.8, r + 0.8, shade);
    if (mood === 'stunned' || isBlinking) {
      p.oval(ex, ey, r, r, fur);
      if (isBlinking) p.rect(ex - r + 1, ey + 1, ex + r - 1, ey + 1, DARK);
      else {
        // зажмурился: > <
        p.line(ex - s * -3, ey - 3, ex + s * -2, ey, DARK);
        p.line(ex - s * -3, ey + 3, ex + s * -2, ey, DARK);
      }
      continue;
    }
    p.oval(ex, ey, r, r, sick > 0.5 ? '#f3f0b4' : '#fff8e2');
    if (sick > 0.5) {
      p.line(ex + s * r, ey, ex + s * 2, ey - 1, '#d96a5c');
      p.line(ex + s * (r - 1), ey + 3, ex + s * 2, ey + 2, '#d96a5c');
    }
    const small = mood === 'pain' ? 1 : mood === 'greedy' ? 2.8 : 2.2,
      [gx, gy] = mood === 'pain' ? [Math.sin(time / 40) * 0.3, 0] : gaze;
    p.oval(ex + gx * (r - 2.4), ey + gy * (r - 2.4), small, small, DARK);
    p.dot(ex + gx * (r - 2.4) - 1, ey + gy * (r - 2.4) - 1, '#ffffff');
    // веки: злится, брезгует или еле смотрит
    const lid = mood === 'disgust' ? 0.55 : mood === 'happy' ? 0.3 : sick > 0.5 && !isWide ? 0.42 : 0;
    if (lid) {
      const low = ey - r + 2 * r * lid * (mood === 'disgust' && s > 0 ? 0.55 : 1);
      for (let v = ey - r - 1; v <= low; v++) {
        const w = Math.sqrt(Math.max(0, (r + 0.6) ** 2 - (v - ey) ** 2));
        p.rect(ex - w, v, ex + w, v, v + 1 > low ? DARK : fur);
      }
    }
    if (mood === 'angry')
      p.poly(
        [
          [ex + s * 7, ey - 8],
          [ex + s * 7, ey - 4],
          [ex - s * 5, ey],
          [ex - s * 6, ey - 3],
        ],
        shade,
      );
  }
  // нос пуговкой
  p.oval(x, y + 5, 2, 1.4, sick > 0.5 ? '#5a6b2a' : '#4a1734');
  p.dot(x - 1, y + 4, '#ffd4e2');
}

// ---------- наросты ----------
export function paintGrowth(
  p: Painter,
  [dx, dy]: Point,
  k: number,
  { fur, shade, light }: Paints,
  { time }: EaterPose,
) {
  const x = dx * CELL_PIXELS + 7,
    y = dy * CELL_PIXELS + 7,
    r = 7 * k;
  if (r < 1) return;
  // перемычка к телу
  p.oval(
    mix(x, Math.min(40, Math.max(4, x)), 0.6),
    mix(y, Math.min(40, Math.max(6, y)), 0.6),
    r * 0.8,
    r * 0.8,
    shade,
  );
  p.oval(x, y, r, r, shade);
  p.oval(x, y - 0.8, r - 0.6, r - 1, fur);
  p.oval(x - r * 0.3, y - r * 0.55, r * 0.4, r * 0.22, light);
  if (k < 0.9) return;
  // у каждого свой глазок и щербатый ротик
  const isShut = Math.sin(time / 700 + dx * 3 + dy) > 0.95;
  p.oval(x, y - 1, 2.6, isShut ? 0.4 : 2.6, isShut ? DARK : '#fff8e2');
  if (!isShut) p.rect(x, y - 1, x + 1, y, DARK);
  p.rect(x - 3, y + 3.6, x + 3, y + 4, DARK);
  p.dot(x - 1, y + 4, CLAW);
}

// почка: розовый пузырь, ещё не твёрдый
export function paintBud(p: Painter, [dx, dy]: Point, time: number) {
  const x = dx * CELL_PIXELS + 7,
    y = dy * CELL_PIXELS + 7,
    r = 3.6 + Math.sin(time / 170) * 0.8;
  const [nearX, nearY] = [Math.min(41, Math.max(3, x)), Math.min(41, Math.max(5, y))];
  p.line(nearX, nearY, x, y, '#d9546f');
  p.oval(x, y, r, r, '#d9546f');
  p.oval(x, y - 0.6, r - 1, r - 1, '#ff9aa8');
  p.dot(x - 1, y - 2, '#fff1f3');
}
