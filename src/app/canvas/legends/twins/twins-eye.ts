/** Близнецы: один глаз по пикселям. Рисуем верхний, нижний получается отражением, а свет у обоих сверху */
import type { Side } from '../../../../domain/arena/mechanics/split-field';
import { pixelPainter } from '../../sprites/pixels';
import { mix } from '../motion';
import type { Brush } from '../../pixi/brush';

export const EYE_PIXEL = 3; // точек холста в одном пикселе глаза
// Ряды считаем от спины глаза к полю. Первые OUTSIDE рядов за краем холста: видны, только когда глаз подаётся вперёд
const OUTSIDE = 8;
export const EYE_GRID = { width: 152, height: 44 + OUTSIDE };
export const EYE_CENTER = { x: 76, y: 17 + OUTSIDE };
export const EYE_OUTSIDE = OUTSIDE * EYE_PIXEL;
const BALL = { rx: 25, ry: 20 };
const IRIS = 9.6;

export interface EyeLook {
  side: Side;
  time: number;
  gazeX: number; // −1…1
  gazeY: number; // −1 на край холста, 1 в глубину поля
  open: number; // веки: 0 сомкнуты, 1 распахнуты
  angry: number; // 0…1: веко прямое и тяжёлое
  pupil: number; // 1 обычный
  blood: number; // 0…1: сколько сосудов видно
  swell: number; // 1 обычный размер
  faded: number; // 0…1: глаз побеждён и высох
  thrash: number; // 0…1: волокна мечутся
}

type Shades = [light: string, base: string, shade: string, dark: string, deep: string];
const WHITE: Shades = ['#fffaf0', '#f1e6dc', '#dcc6be', '#b8959a', '#8a6474'];
const SORE: Shades = ['#ffe6da', '#f4c4ba', '#de9494', '#b35d6c', '#7d3449'];
const DRY: Shades = ['#b9b2ae', '#a29a99', '#878084', '#6a6470', '#4d4856'];

interface EyeColors {
  iris: [rim: string, dark: string, mid: string, light: string, pale: string];
  lid: Shades;
  fiber: [dark: string, base: string, light: string];
}
export const EYE_COLORS: Record<Side, EyeColors> = {
  up: {
    iris: ['#5e2306', '#b0530f', '#e8921c', '#ffcb45', '#fff1ae'],
    lid: ['#eba27c', '#c96f55', '#9c4744', '#6c2836', '#431727'],
    fiber: ['#6c1f33', '#b23d4c', '#ec8a72'],
  },
  down: {
    iris: ['#260d4a', '#5326a0', '#8a4ce2', '#bd88ff', '#efdcff'],
    lid: ['#c493c4', '#93599b', '#6a3a78', '#472357', '#2c143c'],
    fiber: ['#44195c', '#8b4297', '#d98cc6'],
  },
};
const DRY_FIBER: EyeColors['fiber'] = ['#3b3540', '#5d5662', '#7d7680'];
const DRY_LID: Shades = ['#8f8288', '#6f646e', '#554b58', '#3d3543', '#28222f'];

// всегда одно и то же «случайное» число от 0 до 1 для сосуда или зубца века
const scatter = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

let sprite: CanvasRenderingContext2D | null = null;

type Dot = (x: number, y: number, color: string) => void;

export function paintEye(c: Brush, look: EyeLook) {
  const p = pixelPainter(EYE_GRID.width, EYE_GRID.height),
    isUp = look.side === 'up';
  const dot: Dot = (x, y, color) => p.dot(x, isUp ? y : EYE_GRID.height - 1 - Math.round(y), color);
  drawFibers(dot, look);
  drawBall(dot, look, isUp ? 1 : -1);
  // сначала пиксель в пиксель, потом увеличить целиком: иначе при дробном масштабе видны швы
  sprite ??= Object.assign(document.createElement('canvas'), EYE_GRID).getContext('2d')!;
  sprite.clearRect(0, 0, EYE_GRID.width, EYE_GRID.height);
  p.paint(sprite);
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(sprite.canvas, 0, 0, EYE_GRID.width * EYE_PIXEL, EYE_GRID.height * EYE_PIXEL);
  c.restore();
}

// Волокна тянутся назад и в стороны. У побеждённого обвисают
function drawFibers(dot: Dot, { side, time, swell, faded, thrash }: EyeLook) {
  const [dark, base, light] = faded > 0.5 ? DRY_FIBER : EYE_COLORS[side].fiber;
  for (const hand of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const seed = i * 7 + (hand > 0 ? 3 : 0) + (side === 'up' ? 0 : 50),
        length = (11 + scatter(seed) * 22) * (1 + thrash * 0.35) * (1 - faded * 0.45),
        speed = 0.0016 + thrash * 0.006,
        rootY = EYE_CENTER.y - 13 + i * 5 + scatter(seed + 2) * 3,
        rootX =
          EYE_CENTER.x + hand * (BALL.rx * swell * Math.sqrt(1 - ((rootY - EYE_CENTER.y) / 24) ** 2) - 3);
      const rise = mix((i - 2.4) * 2.6 + (scatter(seed + 5) - 0.5) * 12, 9, faded);
      for (let s = 0; s <= 1; s += 0.6 / length) {
        const wave =
            Math.sin(time * speed + seed * 1.7 - s * 4.5) * (2.4 + thrash * 3) * s * (1 - faded * 0.8),
          x = rootX + hand * length * s,
          y = rootY + rise * s * s + wave,
          width = 1.9 * (1 - s) ** 0.8;
        for (let w = -width; w <= width; w += 1) dot(x, y + w, w > width - 1.2 ? dark : base);
        if (s < 0.7) dot(x, y - width, light);
      }
    }
}

const pick = (shades: Shades, level: number, x: number, y: number) => {
  // шахматка на границе тонов вместо плавного перехода
  const step = Math.floor(level + ((x + y) % 2 ? 0.22 : -0.22));
  return shades[Math.min(4, Math.max(0, step))];
};

function drawBall(dot: Dot, look: EyeLook, lightSide: number) {
  const { side, swell, open, angry, faded, blood, time } = look,
    { lid } = EYE_COLORS[side],
    rx = BALL.rx * swell,
    ry = BALL.ry * swell,
    { x: cx, y: cy } = EYE_CENTER,
    lidShades = faded > 0.5 ? DRY_LID : lid,
    white = faded > 0.5 ? DRY : blood > 0.55 ? SORE : WHITE,
    veins = veinPixels(look, rx, ry),
    iris = irisPainter(look);
  for (let y = Math.floor(cy - ry * 1.12); y <= cy + ry * 1.12; y++)
    for (let x = Math.floor(cx - rx * 1.12); x <= cx + rx * 1.12; x++) {
      const u = (x - cx) / rx,
        v = (y - cy) / ry,
        far = Math.hypot(u, v);
      if (far > 1.1) continue;
      const arc = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(u) / 1.04) ** 2)) ** (1 - angry * 0.65),
        ragged = swell > 1.08 ? (scatter(x) - 0.5) * 0.2 * (swell - 1) * 6 : 0, // в ярости края век рваные
        outer = mix(0.2, -1.04, open) * arc + ragged - angry * 0.05 * (1 - Math.abs(u)),
        inner = mix(0.2, 1.06, Math.min(1, open * 1.25)) * arc,
        light = (u * 0.45 + v * lightSide * 0.75) * 1.5;
      if (far > 1.0 || v <= outer || v >= inner) {
        const gap = Math.min(Math.abs(v - outer), Math.abs(v - inner)) * ry;
        const isEdge = far <= 1.02 && (v <= outer ? outer - v : v - inner) * ry < 1.3;
        const isFold = far < 1 && v < outer && Math.abs(gap - 5) < 0.6 && Math.abs(u) < 0.8;
        if (isEdge) dot(x, y, v <= outer ? lidShades[0] : lidShades[1]);
        else dot(x, y, isFold ? lidShades[4] : pick(lidShades, 1.7 + light + far ** 4 * 0.9, x, y));
        continue;
      }
      // под веком лежит тень: глаз влажный и объёмный
      const isUnderLid = (v - outer) * ry < 2.4;
      dot(
        x,
        y,
        iris(x, y, isUnderLid) ??
          (veins.has(y * EYE_GRID.width + x)
            ? isUnderLid || far > 0.86
              ? '#8f2c42'
              : '#d4545c'
            : pick(white, 0.45 + light * 0.6 + far ** 3 * 2 + (isUnderLid ? 1.4 : 0), x, y)),
      );
    }
  // слеза на нижнем крае блестит и медленно ползёт
  if (open > 0.4 && faded < 0.5) {
    const slide = Math.sin(time * 0.0007) * 5;
    for (let i = 0; i < 4; i++) dot(cx - 15 * swell + slide + i, cy - 9 * lightSide * swell, '#ffffff');
    for (let i = 0; i < 2; i++) dot(cx - 16 * swell + slide + i, cy - 7 * lightSide * swell, '#ffffff');
  }
  // ресницы сомкнутого глаза
  if (open < 0.12)
    for (let i = -3; i <= 3; i++) {
      const u = i / 4.2,
        y = cy + 0.2 * Math.sqrt(1 - u * u) * ry;
      for (let k = 1; k < 4; k++) dot(cx + u * rx + i * k * 0.25, y + k, lidShades[4]);
    }
}

// сосуды ветвятся от края к радужке; чем хуже глазу, тем они длиннее
function veinPixels({ side, blood }: EyeLook, rx: number, ry: number) {
  const cells = new Set<number>();
  const count = 9 + Math.round(blood * 9);
  const mark = (far: number, angle: number) =>
    cells.add(
      Math.round(EYE_CENTER.y + Math.sin(angle) * far * ry) * EYE_GRID.width +
        Math.round(EYE_CENTER.x + Math.cos(angle) * far * rx),
    );
  for (let i = 0; i < count; i++) {
    const seed = i + (side === 'up' ? 0 : 40),
      start = (i / count) * Math.PI * 2 + scatter(seed) * 0.5,
      length = 0.2 + scatter(seed + 9) * 0.18 + blood * 0.4;
    for (let s = 0; s < 1; s += 0.03) {
      const bend = Math.sin(s * 7 + seed) * 0.13 * s;
      mark(0.98 - s * length, start + bend);
      if (s > 0.45) mark(0.98 - s * length * 0.92, start + bend + (s - 0.45) * (seed % 2 ? 0.55 : -0.55));
    }
  }
  return cells;
}

function irisPainter({ side, gazeX, gazeY, pupil, swell, faded, time, thrash }: EyeLook) {
  const [rim, dark, mid, light, pale] = EYE_COLORS[side].iris,
    shiver = thrash * Math.sin(time * 0.09) * 0.7,
    cx = Math.round(EYE_CENTER.x + gazeX * 9.5 + shiver),
    cy = Math.round(EYE_CENTER.y + 1.5 + gazeY * 3.4 + thrash * Math.cos(time * 0.071) * 0.5),
    r = IRIS * (1 + (swell - 1) * 0.5),
    squash = 1 - Math.abs(gazeX) * 0.16, // на боку шара круг сжимается
    lit = side === 'up' ? -1 : 1;
  const isPupil = (dx: number, dy: number) =>
    side === 'up'
      ? Math.hypot(dx, dy) <= 3.7 * pupil
      : (Math.abs(dx) / (2.1 * pupil)) ** 1.3 + (Math.abs(dy) / Math.min(r - 1.4, 7.6 * pupil ** 0.4)) ** 2 <=
        1;
  return (x: number, y: number, isDim: boolean) => {
    const dx = (x - cx) / squash,
      dy = y - cy,
      far = Math.hypot(dx, dy) / r;
    if (far > 1 || faded > 0.9) return null;
    // блики: большой сверху слева, малый напротив; у обоих глаз свет сверху
    const shineX = x - cx,
      shineY = (y - cy) * lit * -1;
    if (shineX >= -5 && shineX <= -3 && shineY >= -5 && shineY <= -4) return '#ffffff';
    if (shineX === -4 && shineY === -3) return '#ffffff';
    if (shineX === 4 && shineY === 4) return pale;
    if (isPupil(dx, dy)) return '#120c16';
    if (far > 0.87) return rim;
    if (isDim) return dark;
    const ray = Math.sin(Math.atan2(dy, dx) * 13 + far * 3);
    if (isPupil(dx * 0.72, dy * 0.8)) return ray > 0 ? pale : light;
    return ray > 0.45 ? light : ray < -0.55 || far > 0.74 ? dark : mid;
  };
}
