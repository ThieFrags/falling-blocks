/** Хранитель времени: где что стоит на холсте и какого цвета */
import type { Point } from '../../../../domain/types';
import type { MoveRecord } from '../../../../domain/arena/mechanics/move-record';
import { matrixCells } from '../../../../domain/arena/legend';

export const CELL = 30;
export const SIZE = { width: 660, height: 640 };
export const FIELD = { x: 12, y: 28 }; // над полем балка с метками столбцов
export const PX = 3; // «пиксель» совы
export const DIAL = { x: 492, y: 344, face: 111, rim: 126 };
export const PERCH_Y = 488;

export const TEAL = { dark: '#152f3d', base: '#24485a', soft: '#356579', light: '#5b9aa8' };
export const BRASS = { dark: '#7a4d1c', base: '#c98f35', light: '#ffdf8a' };
export const IVORY = { dark: '#c9b68a', base: '#f1e4c0', light: '#fffaea' };
export const INK = '#1a1420';
export const GHOST = '#d6fff2'; // прошлое: копии, их контуры и выбранное деление
export const GLOW = '#7de8e0';
export const DANGER = '#ff6474';

// окошко деления: поле в миниатюре, столбцы те же десять, высоты хватает стоячей палке
export const WINDOW = { cell: 9, columns: 10, rows: 4, gapX: 11, gapY: 10 };
// по часовой от верхнего правого
const QUADRANTS: Point[] = [
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
];
export const quadrantOf = (sector: number) => QUADRANTS[sector % QUADRANTS.length];
export const NUMERALS = ['I', 'II', 'III', 'IV'];

export function windowAt(sector: number) {
  const [sx, sy] = quadrantOf(sector),
    width = WINDOW.columns * WINDOW.cell,
    height = WINDOW.rows * WINDOW.cell;
  return {
    x: DIAL.x + (sx > 0 ? WINDOW.gapX : -WINDOW.gapX - width),
    y: DIAL.y + (sy > 0 ? WINDOW.gapY : -WINDOW.gapY - height),
    width,
    height,
  };
}

// клетки записанной фигуры в её столбцах; нижняя стоит на дне окошка. Точки холста
export function miniCells({ m, x }: MoveRecord, sector: number): Point[] {
  const cells = matrixCells(m),
    low = Math.max(...cells.map(([, j]) => j)),
    { x: left, y: top } = windowAt(sector);
  return cells.map(([i, j]) => [
    left + (x + i) * WINDOW.cell,
    top + (WINDOW.rows - 1 - (low - j)) * WINDOW.cell,
  ]);
}

export const fieldPoint = ([x, y]: Point): Point => [FIELD.x + x * CELL, FIELD.y + y * CELL];
