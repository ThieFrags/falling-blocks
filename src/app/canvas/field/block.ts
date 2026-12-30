/** один блок */
import type { Cell, Piece } from '../../../domain/types';
import { isColor } from '../../../domain/config/shared/piece-shapes';
import { boss } from '../../../domain/state/state';
import { isPetrified, petrified, unwrapped } from '../../../domain/engine/board';
import { fx } from './fx';
import { icon } from '../sprites/icons';
import { DISPLAY_FONT } from '../../common/fonts';

export const RAINBOW = ['#ff5d6c', '#ffd166', '#6ee7a0', '#4cc9f0', '#b388ff'];
export let dynamiteSprite: HTMLCanvasElement | null = null;

// мусор от боссов: основной цвет и цвет деталей
export const DEBRIS: Record<string, [base: string, detail: string]> = {
  junk: ['#7d8290', '#4f535f'],
  cream: ['#ffe9f0', '#ff8fb8'],
  crumb: ['#f3cfdc', '#b85f83'], // крем, оставшийся после первого ряда
  hard: ['#2fb0c4', '#c8fffb'],
  crack: ['#4d7f8c', '#1d3a44'],
  bomb: ['#34333f', '#e5303a'],
  stone: ['#8b7fa8', '#5d5378'], // гигантская фигура
  root: ['#8a5a2f', '#5a3617'], // корень Баобабыча
  // живые блоки
  ice: ['#8fd4f5', '#ffffff'],
  sand: ['#e0bd6a', '#b08a42'],
  lava: ['#c9321a', '#ffc23a'],
};

export function drawDebris(c: CanvasRenderingContext2D, X: number, Y: number, kind: string, s: number) {
  const u = s / 10,
    [base, detail] = DEBRIS[kind],
    put = (x: number, y: number, w: number, h: number, color = detail) => {
      c.fillStyle = color;
      c.fillRect(X + x * u, Y + y * u, w * u, h * u);
    };
  put(0.2, 0.2, 9.6, 9.6, base);
  put(0.2, 0.2, 9.6, 1, '#ffffff50');
  put(0.2, 8.8, 9.6, 1, '#00000050');
  if (kind === 'junk') {
    for (const [x, y, w, h] of [
      [2, 3, 3, 1],
      [4, 4, 1, 2],
      [5, 5, 3, 1],
      [2, 7, 2, 1],
      [7, 2, 1, 2],
    ])
      put(x, y, w, h);
  } else if (kind === 'cream') {
    put(0.2, 6, 9.6, 2.8);
    for (const x of [1, 4, 7]) put(x, 6, 2, 1.4, base);
    put(4, 2, 2, 2, '#e5303a');
  } else if (kind === 'crumb') {
    put(0.2, 6, 9.6, 2.8);
    for (const [x, y, w, h] of [
      [4, 1, 1, 2],
      [5, 3, 1, 2],
      [3, 4, 2, 1],
      [7, 2, 1, 2],
    ])
      put(x, y, w, h);
  } else if (kind === 'hard') {
    put(2, 2, 2, 5);
    put(4, 2, 1, 3, '#ffffff');
    put(6, 5, 2, 3);
  } else if (kind === 'crack') {
    for (const [x, y, w, h] of [
      [4, 1, 1, 3],
      [5, 3, 1, 3],
      [3, 5, 2, 1],
      [2, 6, 1, 2],
      [6, 6, 1, 3],
    ])
      put(x, y, w, h);
  } else if (kind === 'stone') {
    for (const [x, y, w, h] of [
      [2, 2, 2, 2],
      [6, 2, 2, 2],
      [2, 6, 2, 2],
      [6, 6, 2, 2],
    ])
      put(x, y, w, h);
    put(2, 2, 1, 1, '#c8bfe0');
    put(6, 2, 1, 1, '#c8bfe0');
  } else if (kind === 'root') {
    for (const [x, y, w, h] of [
      [2, 0.2, 1, 6],
      [3, 6, 1, 3.8],
      [5, 0.2, 1, 3],
      [6, 3, 1, 6.8],
      [8, 1, 1, 5],
    ])
      put(x, y, w, h);
    put(4, 1, 1, 5, '#b07a45');
    put(7, 4, 1, 4, '#b07a45');
  } else if (kind === 'ice') {
    for (const [x, y, w, h] of [
      [2, 2, 3, 1],
      [2, 3, 1, 2],
      [6, 5, 2, 1],
      [5, 6, 2, 1],
      [4, 7, 2, 1],
    ])
      put(x, y, w, h);
  } else if (kind === 'sand') {
    for (const [x, y] of [
      [2, 2],
      [5, 3],
      [7, 2],
      [3, 5],
      [6, 6],
      [2, 7],
      [8, 5],
      [5, 8],
    ])
      put(x, y, 1, 1);
    put(4, 4, 1, 1, '#fff0c0');
    put(7, 7, 1, 1, '#fff0c0');
  } else if (kind === 'lava') {
    const flow = Math.floor(performance.now() / 260) % 2;
    for (const [x, y, w, h] of [
      [2, 2 + flow, 3, 1],
      [4, 3 + flow, 1, 2],
      [6, 5, 2, 2 - flow],
      [3, 6, 2, 1 + flow],
      [7, 2, 1, 1],
    ])
      put(x, y, w, h);
    put(3, 6 + flow, 1, 1, '#fff6c8');
  } else {
    c.fillStyle = '#ffffff';
    c.font = `700 ${s * 0.62}px ${DISPLAY_FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    put(1.5, 1.5, 7, 7);
    c.fillStyle = '#ffffff';
    c.fillText(String(boss.bombLeft || '!'), X + s / 2, Y + s / 2 + u * 0.4);
  }
}

// чем рисовать клетку фигуры: v из её матрицы
export function pieceCell(p: Piece, v: number) {
  const cell = v === 2 ? 'rb' : p.tnt ? 'tnt' : p.c;
  return p.isStone ? petrified(cell) : cell;
}

// камень поверх блока: цвет еле виден, трещины и заклёпки
function drawStone(c: CanvasRenderingContext2D, X: number, Y: number, u: number) {
  const put = (color: string, cells: number[][]) => {
    c.fillStyle = color;
    for (const [x, y, w, h] of cells) c.fillRect(X + x * u, Y + y * u, w * u, h * u);
  };
  put('#6d7080d0', [[0.2, 0.2, 9.6, 9.6]]);
  put('#b9bcc9', [
    [0.2, 0.2, 9.6, 1],
    [0.2, 0.2, 1, 9.6],
  ]);
  put('#3c3e4a', [
    [0.2, 8.8, 9.6, 1],
    [8.8, 0.2, 1, 9.6],
    [3, 2, 1, 2],
    [4, 4, 2, 1],
    [6, 5, 1, 2],
    [2, 6, 2, 1],
  ]);
  put('#d6d8e2', [
    [6, 2, 1, 1],
    [4, 7, 1, 1],
  ]);
}

// подтёки крема на склеенном блоке
function drawGlue(c: CanvasRenderingContext2D, X: number, Y: number, u: number) {
  const [base, detail] = DEBRIS.cream;
  c.fillStyle = base;
  c.fillRect(X + 0.2 * u, Y + 0.2 * u, 9.6 * u, 2.6 * u);
  for (const [x, h] of [
    [1, 3],
    [4, 5],
    [7, 2],
  ])
    c.fillRect(X + x * u, Y + 2 * u, 2 * u, h * u);
  c.fillStyle = detail;
  c.fillRect(X + 0.2 * u, Y + 0.2 * u, 9.6 * u, u);
}

// один блок в клетке x, y; color: цвет фигуры, 'water', 'tnt' или 'rb…', s: размер клетки
export function drawBlock(c: CanvasRenderingContext2D, x: number, y: number, color: string, s: number) {
  const X = x * s,
    Y = y * s,
    u = s / 10, // «пиксель» блока
    now = performance.now();
  if (now < fx.rainbowUntil && color.length === 7 && color[0] === '#')
    color = `hsl(${((x + y) * 28 + now * 0.5) % 360} 100% 62%)`;
  if (color === 'tnt') {
    dynamiteSprite ??= icon('dynamite');
    c.fillStyle = '#5a1218';
    c.fillRect(X + 1, Y + 1, s - 2, s - 2);
    c.imageSmoothingEnabled = false;
    c.drawImage(dynamiteSprite, X + 2, Y + 2, s - 4, s - 4);
    return;
  }
  if (color === 'water') {
    c.fillStyle = '#2f7fd0cc';
    c.fillRect(X, Y, s, s);
    c.fillStyle = '#c8ecffb0';
    c.fillRect(X + u * 1.5, Y + u * 3, u * 4, u);
    c.fillRect(X + u * 4.5, Y + u * 6.5, u * 4, u);
    return;
  }
  const inside = unwrapped(color);
  if (inside) {
    drawBlock(c, x, y, inside, s);
    (isPetrified(color) ? drawStone : drawGlue)(c, X, Y, u);
    return;
  }
  if (color in DEBRIS) {
    drawDebris(c, X, Y, color, s);
    return;
  }
  const special = color.startsWith('rb');
  if (special) {
    const g = c.createLinearGradient(X, Y, X + s, Y + s);
    RAINBOW.forEach((col, i) => g.addColorStop(i / 4, col));
    c.fillStyle = g;
  } else c.fillStyle = color;
  c.fillRect(X + 0.5, Y + 0.5, s - 1, s - 1);
  // фаска: свет сверху и слева, тень снизу и справа
  c.fillStyle = '#ffffff66';
  c.fillRect(X + 0.5, Y + 0.5, s - 1, u);
  c.fillStyle = '#ffffff38';
  c.fillRect(X + 0.5, Y + u, u, s - u - 0.5);
  c.fillStyle = '#00000047';
  c.fillRect(X + 0.5, Y + s - u - 0.5, s - 1, u);
  c.fillStyle = '#0000002e';
  c.fillRect(X + s - u - 0.5, Y + u, u, s - 2 * u);
  if (special) {
    c.fillStyle = '#fff';
    c.font = `${s * 0.7}px system-ui`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('★', X + s / 2, Y + s / 2 + 1);
    return;
  }
  c.fillStyle = '#00000024';
  c.fillRect(X + 3 * u, Y + 3 * u, 4 * u, 4 * u);
  c.fillStyle = '#ffffff33';
  c.fillRect(X + 3 * u, Y + 6 * u, 4 * u, u);
  c.fillStyle = '#ffffffb0';
  c.fillRect(X + 2 * u, Y + 2 * u, u, u);
}

// основной цвет клетки
export const hexOf = (c: Cell) =>
  isColor(c)
    ? c
    : c === 'water'
      ? '#4a9cff'
      : (DEBRIS[isPetrified(c) ? 'stone' : unwrapped(c) ? 'cream' : (c ?? '')]?.[0] ?? '#ffffff');
