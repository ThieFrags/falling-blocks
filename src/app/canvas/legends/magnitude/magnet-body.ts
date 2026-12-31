/** Магнитуда: подкова. Каждый вид рисуется по пикселям один раз и дальше ставится готовой картинкой */
import { el } from '../../../common/dom';
import { type PixelPainter, pixelPainter } from '../../sprites/pixels';
import { AXIS_LENGTH, BACK_X, PIXEL, type Pole, SIZE, projectToAxis } from './magnitude-layout';
import type { Brush } from '../../pixi/brush';

const W = SIZE.width / PIXEL,
  H = SIZE.height / PIXEL,
  HALF = 13; // половина толщины

// от света к тени
export const RAMPS = {
  top: ['#ffb3a0', '#f4524d', '#cf2f3b', '#96203a', '#5c1230'],
  bottom: ['#b5dcff', '#4f93f5', '#2f68d8', '#234a9e', '#172c66'],
  steel: ['#f4f7ff', '#c3cbdc', '#939db3', '#656e86', '#3d4358'],
  copper: ['#ffe3a8', '#f2a154', '#c96f2f', '#8b421d', '#4d2114'],
  dead: ['#b9b6bd', '#8b8893', '#6d6a76', '#514e5b', '#35323f'],
};
export type Ramp = keyof typeof RAMPS;

export interface BodyLook {
  isBroken: boolean; // вторая фаза: обшивка лопнула, видна обмотка
  isDead: boolean;
}

const COILS = [
  [128, 172],
  [AXIS_LENGTH - 172, AXIS_LENGTH - 128],
];
const inRanges = (v: number, ranges: number[][]) => ranges.some(([from, to]) => v >= from && v <= to);

function bodyPixel(x: number, y: number, { isBroken, isDead }: BodyLook) {
  const { far, along, normal } = projectToAxis(x, y),
    fromPole = Math.min(along, AXIS_LENGTH - along),
    middle = Math.abs(along - AXIS_LENGTH / 2);
  const isCoil = isBroken && inRanges(along, COILS),
    isCollar = (fromPole > 30 && fromPole < 38) || (middle > 17 && middle < 23);
  const half = HALF + (isCoil || isCollar ? 2 : 0);
  if (Math.abs(far) > half) return null;
  // свет сверху слева, металл круглый
  const lit = (far / half) * -(normal[0] * 0.6 + normal[1] * 0.8);
  let tone = lit > 0.72 ? 1 : lit > 0.32 ? 0 : lit > -0.2 ? 1 : lit > -0.62 ? 2 : 3;
  let ramp: Ramp = isDead ? 'dead' : along < AXIS_LENGTH / 2 ? 'top' : 'bottom';
  if (isCoil) {
    ramp = isDead ? 'steel' : 'copper';
    const strand = (along + far * 0.35 + 400) % 5;
    if (strand < 1) tone = 4;
    else if (strand > 3.4) tone = Math.min(4, tone + 1);
  } else if (isCollar || middle <= 17) {
    ramp = 'steel';
    if (Math.abs(far) > half - 1.5) tone = 3;
  } else if (isBroken) {
    // царапины и трещины с горячей серединой
    const wave = Math.sin(along * 0.9) * 3 + Math.sin(along * 0.31) * 5,
      isNearCoil = inRanges(along, [
        [104, 128],
        [172, 192],
        [AXIS_LENGTH - 128, AXIS_LENGTH - 104],
        [AXIS_LENGTH - 192, AXIS_LENGTH - 172],
      ]);
    if (isNearCoil && Math.abs(far - wave) < 1) return isDead ? RAMPS.dead[4] : '#fff3a0';
    if (isNearCoil && Math.abs(far - wave) < 2.2) return isDead ? RAMPS.dead[4] : '#ff9d2e';
    if ((along * 7 + far * 3) % 61 < 2) tone = Math.min(4, tone + 1);
  }
  return RAMPS[ramp][tone];
}

function rivets(p: PixelPainter) {
  for (const y of [H / 2 - 20, H / 2 + 20])
    for (const x of [BACK_X - 9, BACK_X, BACK_X + 9]) {
      p.rect(x, y - 0.5, x + 1, y + 0.5, RAMPS.steel[0]);
      p.dot(x + 1, y + 1, RAMPS.steel[4]);
    }
}

type Painter = (p: PixelPainter, x: number, y: number) => void;
const nail =
  (dx: number, dy: number): Painter =>
  (p, x, y) => {
    p.line(x, y, x + dx, y + dy, RAMPS.steel[1]);
    p.line(x + 1, y, x + dx + 1, y + dy, RAMPS.steel[3]);
    const side = Math.abs(dx) > Math.abs(dy) ? [0, 2] : [2, 0];
    p.line(x + dx - side[0], y + dy - side[1], x + dx + side[0], y + dy + side[1], RAMPS.steel[0]);
  };
const gear: Painter = (p, x, y) => {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    p.rect(
      x + Math.cos(a) * 7 - 1,
      y + Math.sin(a) * 7 - 1,
      x + Math.cos(a) * 7 + 1,
      y + Math.sin(a) * 7 + 1,
      RAMPS.copper[2],
    );
  }
  p.oval(x, y, 6, 6, RAMPS.copper[1]);
  p.oval(x + 1, y + 1, 4, 4, RAMPS.copper[2]);
  p.oval(x, y, 2, 2, '#1b1420');
};
const nut: Painter = (p, x, y) => {
  p.oval(x, y, 4, 3.4, RAMPS.steel[2]);
  p.oval(x - 1, y - 1, 2.5, 1.6, RAMPS.steel[0]);
  p.oval(x, y, 1.4, 1.2, '#1b1420');
};
const wrench: Painter = (p, x, y) => {
  p.poly(
    [
      [x, y],
      [x + 14, y - 14],
      [x + 17, y - 11],
      [x + 3, y + 3],
    ],
    RAMPS.steel[2],
  );
  p.line(x + 1, y, x + 14, y - 13, RAMPS.steel[0]);
  p.oval(x + 17, y - 14, 5, 5, RAMPS.steel[1]);
  p.rect(x + 17, y - 19, x + 21, y - 15, '#1b1420');
};

// Железки, которые налипли во второй фазе. Во время перехода они прилетают по одной
export const SCRAP: { x: number; y: number; paint: Painter }[] = [
  { x: 26, y: 26, paint: gear },
  { x: 9, y: 62, paint: nail(-8, -5) },
  { x: 9, y: 74, paint: nail(-8, 3) },
  { x: 37, y: 84, paint: nut },
  { x: 8, y: 132, paint: nail(-7, -6) },
  { x: 8, y: 138, paint: nail(-7, 4) },
  { x: 38, y: 128, paint: nail(9, -6) },
  { x: 37, y: 224, paint: nail(10, 4) },
  { x: 8, y: 216, paint: nail(-7, 1) },
  { x: 34, y: 258, paint: nut },
  { x: 9, y: 276, paint: nail(-8, 5) },
  { x: 14, y: 334, paint: wrench },
  { x: 74, y: 4, paint: nail(6, -4) },
  { x: 60, y: 344, paint: nail(-6, 5) },
];

const sprites = new Map<string, HTMLCanvasElement>();
// рисунок делается один раз на каждый ключ
export function sprite(key: string, w: number, h: number, draw: (p: PixelPainter) => void) {
  let canvas = sprites.get(key);
  if (!canvas) {
    canvas = Object.assign(el('canvas'), { width: w, height: h });
    const p = pixelPainter(w, h);
    draw(p);
    p.paint(canvas.getContext('2d')!);
    sprites.set(key, canvas);
  }
  return canvas;
}

const bodySprite = (look: BodyLook) =>
  sprite(`body${look.isBroken}${look.isDead}`, W, H, p => {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W / 1.6; x++) {
        const color = bodyPixel(x, y, look);
        if (color) p.dot(x, y, color);
      }
    rivets(p);
  });

const SCRAP_SIZE = 48;
const scrapSprite = (index: number) =>
  sprite(`scrap${index}`, SCRAP_SIZE, SCRAP_SIZE, p => SCRAP[index].paint(p, SCRAP_SIZE / 2, SCRAP_SIZE / 2));

type Canvas = Brush;

// half: только верхняя или нижняя половина, для разлома в конце
export function drawBody(c: Canvas, look: BodyLook, half?: Pole) {
  const top = half === 'bottom' ? H / 2 : 0,
    height = half ? H / 2 : H;
  c.imageSmoothingEnabled = false;
  c.drawImage(bodySprite(look), 0, top, W, height, 0, top * PIXEL, W * PIXEL, height * PIXEL);
}

// at: сдвиг от своего места в точках холста
export function drawScrap(c: Canvas, index: number, dx = 0, dy = 0, turn = 0) {
  const { x, y } = SCRAP[index],
    size = SCRAP_SIZE * PIXEL;
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(x * PIXEL + dx, y * PIXEL + dy);
  c.rotate(turn);
  c.drawImage(scrapSprite(index), -size / 2, -size / 2, size, size);
  c.restore();
}
