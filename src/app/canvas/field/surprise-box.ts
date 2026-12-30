/** коробка Гада: закрытая на поле и в «Дальше», раскрытие */
import type { Piece } from '../../../domain/types';
import { SURPRISE_BOX } from '../../../domain/config/modes/boss-phases';
import { BOARD_ROWS } from '../../../domain/config/shared/board-size';
import { game } from '../../../domain/state/state';
import { boxCorner } from '../../../domain/rules/boss';
import { reducedMotion } from '../../common/dom';
import { CELL } from './canvas';
import { fx } from './fx';

export const BOX_COLOR = '#ff5fa8'; // розовый, как у Гада

const OPEN_MS = 800,
  HOLD_FLASH_MS = 450,
  UNITS = 10, // в клетке десять пикселей рисунка
  W = SURPRISE_BOX.width * UNITS,
  H = SURPRISE_BOX.height * UNITS;

const DARK = '#5b1240',
  WALL = '#e2478f',
  WALL_STRIPE = '#ffd23f',
  LID = '#ff7fb8';
const CONFETTI = ['#ffd23f', '#5ce1ff', '#6ee7a0', '#ff5fa8', '#ffffff'];

type Part = [color: string, x: number, y: number, w: number, h: number];

const BODY: Part[] = [
  [DARK, 1, 5, 38, 15],
  [WALL, 2, 6, 36, 13],
  [WALL_STRIPE, 5, 6, 3, 13],
  [WALL_STRIPE, 32, 6, 3, 13],
  // табличка со знаком вопроса
  [DARK, 14, 6, 12, 13],
  ['#ffffff', 17, 8, 5, 2],
  ['#ffffff', 21, 9, 2, 3],
  ['#ffffff', 19, 12, 3, 1.6],
  ['#ffffff', 19, 15.5, 2, 2],
];
const LID_PARTS: Part[] = [
  [DARK, 0, 1, W, 6],
  [LID, 1, 2, W - 2, 4],
  ['#ffc2dd', 1, 2, W - 2, 1],
  [WALL_STRIPE, 17, 0, 6, 6],
];

function put(c: CanvasRenderingContext2D, parts: Part[], u: number) {
  for (const [color, x, y, w, h] of parts) {
    c.fillStyle = color;
    c.fillRect(x * u, y * u, w * u, h * u);
  }
}

// закрытая: внутри кто-то толкает крышку. u: сколько точек холста в пикселе рисунка
export function drawBox(c: CanvasRenderingContext2D, x: number, y: number, u: number) {
  const beat = reducedMotion() ? 1 : (performance.now() % 1100) / 260,
    lift = beat < 1 ? Math.sin(beat * Math.PI) * 1.6 : 0;
  c.save();
  c.translate(x, y);
  put(c, BODY, u);
  c.translate(0, -lift * u);
  put(c, LID_PARTS, u);
  c.restore();
}

// Вместо тени фигуры: где встанет сама коробка. По ней форму не угадать, она смотрит только на поле
export function drawClosedPiece(c: CanvasRenderingContext2D, p: Piece) {
  const { width, height } = SURPRISE_BOX,
    [x, y] = boxCorner(p),
    fits = (top: number) =>
      top + height <= BOARD_ROWS &&
      !game.grid.slice(Math.max(0, top), top + height).some(r => r.slice(x, x + width).some(Boolean));
  let floor = y;
  while (fits(floor + 1)) floor++;
  c.strokeStyle = BOX_COLOR;
  c.fillStyle = BOX_COLOR + '1c';
  c.lineWidth = 2;
  c.setLineDash([7, 5]);
  c.fillRect(x * CELL, floor * CELL, width * CELL, height * CELL);
  c.strokeRect(x * CELL + 3, floor * CELL + 3, width * CELL - 6, height * CELL - 6);
  c.setLineDash([]);
  drawBox(c, x * CELL, y * CELL, CELL / UNITS);
}

// крышка улетает, стенки падают, выскакивает пружина, сыплется конфетти. Фигура рисуется поверх
export function drawBoxOpening(c: CanvasRenderingContext2D) {
  if (!fx.box) return;
  const { x, y, start } = fx.box,
    t = performance.now() - start,
    k = t / OPEN_MS,
    u = CELL / UNITS;
  if (k >= 1) {
    fx.box = null;
    return;
  }
  c.save();
  c.translate(x * CELL, y * CELL);
  if (reducedMotion()) {
    c.globalAlpha = 1 - k;
    c.strokeStyle = BOX_COLOR;
    c.lineWidth = 3;
    c.strokeRect(2, 2, W * u - 4, H * u - 4);
    c.restore();
    return;
  }
  drawSpring(c, k, u);
  for (const side of [-1, 1]) drawHalf(c, side, k, u);
  c.save();
  c.globalAlpha = 1 - k;
  c.translate((W / 2) * u + 60 * k, 4 * u - 130 * k + 90 * k * k);
  c.rotate(k * 2.4);
  c.translate((-W / 2) * u, -4 * u);
  put(c, LID_PARTS, u);
  c.restore();
  drawConfetti(c, t / 1000, 1 - k * k, u);
  c.restore();
}

// половина коробки заваливается наружу
function drawHalf(c: CanvasRenderingContext2D, side: number, k: number, u: number) {
  c.save();
  c.globalAlpha = Math.max(0, 1 - k * 1.8);
  c.translate((side < 0 ? 0 : W) * u, H * u);
  c.rotate(side * k * 1.6);
  c.translate((side < 0 ? 0 : -W) * u, -H * u);
  c.beginPath();
  c.rect((side < 0 ? 0 : W / 2) * u, 0, (W / 2) * u, H * u);
  c.clip();
  put(c, BODY, u);
  c.restore();
}

function drawSpring(c: CanvasRenderingContext2D, k: number, u: number) {
  const height = 62 * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.75),
    middle = (W / 2) * u,
    TURNS = 7;
  c.globalAlpha = Math.max(0, 1 - k * 1.2);
  c.strokeStyle = '#c9ccda';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(middle, H * u);
  for (let i = 1; i <= TURNS; i++)
    c.lineTo(middle + (i % 2 ? 11 : -11), H * u - ((H * u * 0.5 + height) * i) / TURNS);
  c.stroke();
  // на пружине нос клоуна
  const top = H * u * 0.5 - height;
  c.fillStyle = '#e5303a';
  c.fillRect(middle - 9, top - 14, 18, 18);
  c.fillStyle = '#ff9aa0';
  c.fillRect(middle - 6, top - 11, 5, 5);
}

function drawConfetti(c: CanvasRenderingContext2D, seconds: number, alpha: number, u: number) {
  c.globalAlpha = alpha;
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI * (0.08 + 0.84 * ((i * 0.618) % 1)), // веером вверх
      speed = 90 + ((i * 47) % 130),
      size = 4 + (i % 3) * 1.5;
    c.fillStyle = CONFETTI[i % CONFETTI.length];
    c.fillRect(
      (W / 2) * u + Math.cos(a) * speed * seconds,
      (H / 2) * u + Math.sin(a) * speed * seconds + 190 * seconds * seconds,
      size,
      size * (0.4 + 0.6 * Math.abs(Math.sin(seconds * 9 + i))),
    );
  }
}

// коробку убрали в Hold: окошко вспыхивает, и видно, что было внутри
export function drawHoldFlash(c: CanvasRenderingContext2D) {
  if (!fx.box?.inHold) return;
  const left = 1 - (performance.now() - fx.box.start) / HOLD_FLASH_MS;
  if (left <= 0) return;
  c.globalAlpha = left * 0.8;
  c.fillStyle = BOX_COLOR;
  c.fillRect(0, 0, 80, 64);
  c.globalAlpha = 1;
}
