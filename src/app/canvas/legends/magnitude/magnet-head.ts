/** Магнитуда: лица на полюсах. Красное вспыльчивое, синее холодное */
import type { PixelPainter } from '../../sprites/pixels';
import { RAMPS, sprite } from './magnet-body';
import { PIXEL, type Pole, headCenter } from './magnitude-layout';
import type { Brush } from '../../pixi/brush';

export type Mouth = 'shut' | 'snarl' | 'open' | 'roar' | 'snore' | 'yawn' | 'laugh' | 'hurt';

export interface HeadLook {
  pole: Pole;
  lids: number; // 0 открыты, LIDS закрыты
  mouth: Mouth;
  gaze: [number, number]; // куда сдвинуты зрачки, −2…2 и −1…1
  isBroken: boolean; // вторая фаза
  isDead: boolean;
}

export const LIDS = 4;
const W = 108,
  H = 36,
  C = W / 2;
const INK = '#1a0d18';

type Paint = (p: PixelPainter, y: number, look: HeadLook, ramp: string[]) => void;

const mirrorX = (points: number[][]) => points.map(([x, y]) => [W - x, y]);

// стальной наконечник, он смотрит на поле
function drawCap(p: PixelPainter, { pole, isBroken, isDead }: HeadLook) {
  const steel = isDead ? RAMPS.dead : RAMPS.steel,
    isTop = pole === 'top',
    y = (v: number) => (isTop ? 26 + v : 9 - v); // v: от лица к полю
  for (let v = 0; v <= 5; v++) {
    const half = 36 - v;
    p.rect(C - half, y(v), C + half, y(v), steel[v === 0 ? 3 : v < 3 ? 1 : 2]);
  }
  p.rect(C - 30, y(1), C + 6, y(1), steel[0]);
  for (let x = -30; x <= 30; x += isBroken ? 6 : 12) {
    if (!isBroken) p.rect(C + x - 1, y(3), C + x, y(4), steel[4]);
    // во второй фазе край рваный, как пила
    else
      p.poly(
        [
          [C + x - 3, y(5)],
          [C + x + 3, y(5)],
          [C + x, y(9)],
        ],
        steel[x % 12 ? 1 : 2],
      );
  }
}

function drawSkull(p: PixelPainter, top: number, { isBroken }: HeadLook, ramp: string[]) {
  const shape = [
    [12, top + 5],
    [18, top],
    [W - 20, top],
    [W - 13, top + 6],
    [W - 13, top + 19],
    [W - 20, top + 25],
    [18, top + 25],
    [12, top + 20],
  ];
  p.poly(shape, ramp[2]);
  p.rect(18, top + 1, W - 21, top + 2, ramp[1]);
  p.rect(20, top + 1, 60, top + 1, ramp[0]);
  p.rect(18, top + 22, W - 21, top + 25, ramp[3]);
  p.rect(W - 17, top + 5, W - 14, top + 20, ramp[3]);
  // щёки
  for (const s of [-1, 1]) p.oval(C + s * 32, top + 15, 5, 4, ramp[1]);
  if (!isBroken) return;
  // рога из гвоздей по бокам и болты в щеках
  for (const flip of [false, true])
    for (const [y0, x1, y1] of [
      [6, 2, 1],
      [12, 0, 11],
      [18, 3, 22],
    ]) {
      const spike = [
        [16, top + y0 - 2],
        [16, top + y0 + 3],
        [x1 + 1, top + y1],
      ];
      p.poly(flip ? mirrorX(spike) : spike, RAMPS.steel[flip ? 2 : 1]);
    }
  for (const s of [-1, 1]) {
    p.oval(C + s * 36, top + 9, 2.4, 2.4, RAMPS.steel[1]);
    p.line(C + s * 36 - 1, top + 10, C + s * 36 + 1, top + 8, RAMPS.steel[4]);
  }
}

// глаза: у красного круглые и жёлтые, у синего узкие со скосом
const drawEyes: Paint = (p, top, { pole, lids, gaze, isBroken, isDead }, ramp) => {
  const isRed = pole === 'top',
    y = top + 10,
    ry = isRed ? 5.4 : 4.4;
  for (const s of [-1, 1]) {
    const x = C + s * 19;
    p.oval(x, y, 9.5, ry + 1.4, ramp[4]);
    if (isDead) {
      for (const k of [-1, 1]) {
        p.line(x - 5, y - 3 * k, x + 5, y + 3 * k, '#e9e4ee');
        p.line(x - 5, y - 3 * k + 1, x + 5, y + 3 * k + 1, '#e9e4ee');
      }
      continue;
    }
    if (lids >= LIDS) {
      p.oval(x, y, 9, ry + 0.6, ramp[3]);
      p.line(x - 8, y + 2, x - 4, y + 4, INK);
      p.rect(x - 4, y + 4, x + 4, y + 4, INK);
      p.line(x + 4, y + 4, x + 8, y + 2, INK);
      continue;
    }
    const glow = isBroken ? (isRed ? '#ffe14a' : '#a6fbff') : isRed ? '#fff0b8' : '#eef6ff';
    p.oval(x, y, 8.4, ry, glow);
    const px = x + gaze[0] * 1.7,
      py = y + 0.5 + gaze[1] * 1.5;
    if (isBroken) {
      p.oval(px, py, 2.8, 3.4, isRed ? '#d3152b' : '#1746d8');
      p.rect(px - 0.5, py - 2, px + 0.5, py + 2, INK);
    } else {
      p.oval(px, py, 2.4, 3, INK);
      p.dot(px - 1, py - 2, '#ffffff');
    }
    // веко опускается сверху
    const cover = (lids / LIDS) * ry * 2;
    if (lids > 0) {
      p.rect(x - 9, y - ry - 1, x + 9, y - ry + cover, ramp[3]);
      p.rect(x - 8, y - ry + cover, x + 8, y - ry + cover, INK);
    }
  }
};

const drawBrows: Paint = (p, top, { pole, lids, mouth, isBroken, isDead }, ramp) => {
  const isCalm = lids >= 3 || isDead,
    isRaised = mouth === 'laugh' || mouth === 'yawn' || mouth === 'hurt',
    isRed = pole === 'top';
  for (const s of [-1, 1]) {
    const inner = C + s * 8,
      outer = C + s * 30,
      yIn = top + (isCalm ? 5 : isRaised ? 3 : 9),
      yOut = top + (isCalm ? 5 : isRaised ? 4 : 1),
      thick = isRed ? 4 : 2.6;
    const color = isBroken
      ? RAMPS.steel[isDead ? 3 : 2]
      : isDead
        ? RAMPS.dead[4]
        : isRed
          ? '#4a0c22'
          : '#0e1c4a';
    p.poly(
      [
        [inner, yIn - thick],
        [outer, yOut - 1],
        [outer - s * 2, yOut + 2],
        [inner, yIn],
      ],
      color,
    );
    if (isBroken) p.line(inner, yIn - thick, outer, yOut - 1, RAMPS.steel[0]);
  }
  // морщина между бровями
  if (!isCalm && !isRaised) p.rect(C - 1, top + 6, C + 1, top + 10, ramp[4]);
};

const teeth = (p: PixelPainter, from: number, to: number, y: number, length: number, step = 5) => {
  for (let x = from; x + step <= to + 1; x += step)
    p.poly(
      [
        [x, y],
        [x + step - 1, y],
        [x + (step - 1) / 2, y + length],
      ],
      '#fffbe6',
    );
};

const drawMouth: Paint = (p, top, { pole, mouth, isBroken }) => {
  const y = top + 17,
    isRed = pole === 'top',
    step = isBroken ? 4 : 5;
  if (mouth === 'snore' || mouth === 'yawn') {
    const ry = mouth === 'yawn' ? 4 : 2;
    p.oval(C, y + 3, mouth === 'yawn' ? 7 : 3, ry, INK);
    if (mouth === 'yawn') p.oval(C, y + 5, 4, 1.4, '#d9566f');
    return;
  }
  if (mouth === 'shut') {
    p.poly(
      [
        [C - 14, y + 5],
        [C - 8, y + 2],
        [C + 8, y + 2],
        [C + 14, y + 5],
        [C + 8, y + 4],
        [C - 8, y + 4],
      ],
      INK,
    );
    // клыки: у красного снизу, у синего сверху
    for (const s of [-1, 1])
      p.poly(
        [
          [C + s * 9 - 2, y + (isRed ? 3 : 3)],
          [C + s * 9 + 2, y + 3],
          [C + s * 9, y + (isRed ? -1 : 7)],
        ],
        '#fffbe6',
      );
    return;
  }
  if (mouth === 'hurt') {
    for (let x = -14; x < 14; x += 4) {
      p.line(C + x, y + 5, C + x + 2, y + 2, INK);
      p.line(C + x + 2, y + 2, C + x + 4, y + 5, INK);
      p.line(C + x, y + 6, C + x + 2, y + 3, INK);
      p.line(C + x + 2, y + 3, C + x + 4, y + 6, INK);
    }
    return;
  }
  const wide = mouth === 'roar' || mouth === 'laugh' ? 22 : mouth === 'open' ? 17 : 15,
    low = mouth === 'snarl' ? 5 : 8,
    lift = mouth === 'laugh' ? -3 : mouth === 'roar' ? 1 : 0;
  p.poly(
    [
      [C - wide, y + lift + (mouth === 'laugh' ? 0 : 2)],
      [C - wide + 5, y],
      [C + wide - 5, y],
      [C + wide, y + lift + (mouth === 'laugh' ? 0 : 2)],
      [C + wide - 6, y + low],
      [C - wide + 6, y + low],
    ],
    INK,
  );
  if (mouth !== 'snarl') p.oval(C, y + low - 1, wide / 2.4, 1.6, isRed ? '#ff6a4d' : '#5fb7ff');
  teeth(p, C - wide + 6, C + wide - 6, y + 1, mouth === 'snarl' ? 2.5 : 3, step);
  teeth(p, C - wide + 8, C + wide - 8, y + low, mouth === 'snarl' ? -2 : -2.5, step);
};

const headSprite = (look: HeadLook) =>
  sprite(`head${Object.values(look).join()}`, W, H, p => {
    const top = look.pole === 'top' ? 2 : 9,
      isAsleep = look.lids >= LIDS && !look.isDead,
      ramp = look.isDead ? RAMPS.dead : RAMPS[look.pole],
      // спящее лицо темнее на тон
      tones = isAsleep ? [ramp[1], ramp[2], ramp[3], ramp[4], ramp[4]] : ramp;
    drawCap(p, look);
    drawSkull(p, top, look, tones);
    drawEyes(p, top, look, tones);
    drawBrows(p, top, look, tones);
    drawMouth(p, top, look, tones);
  });

export interface HeadPose {
  dx?: number;
  dy?: number;
  scaleX?: number;
  scaleY?: number;
  turn?: number;
}

export function drawHead(
  c: Brush,
  look: HeadLook,
  { dx = 0, dy = 0, scaleX = 1, scaleY = 1, turn = 0 }: HeadPose = {},
) {
  const [x, y] = headCenter(look.pole);
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(x + dx, y + dy);
  c.rotate(turn);
  c.scale(scaleX, scaleY);
  c.drawImage(headSprite(look), (-W * PIXEL) / 2, (-H * PIXEL) / 2, W * PIXEL, H * PIXEL);
  c.restore();
}
