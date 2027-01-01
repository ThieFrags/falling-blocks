/** поле: клетки, группы, столбцы */
import type { Cell, Point } from '../types';
import { shuffle } from '../common/random';
import { BOARD_COLUMNS, BOARD_ROWS } from '../config/shared/board-size';
import { COLORS, isColor } from '../config/shared/piece-shapes';
import { game } from '../state/state';
import { perk } from '../rules/perks';

// убрать клетки: всё, что было над ними в тех же столбцах, падает вниз
export function removeCells(list: Point[]) {
  const gone = new Set(list.map(([x, y]) => y * BOARD_COLUMNS + x));
  for (let x = 0; x < BOARD_COLUMNS; x++) {
    const col: Cell[] = [];
    for (let y = 0; y < BOARD_ROWS; y++) if (!gone.has(y * BOARD_COLUMNS + x)) col.push(game.grid[y][x]);
    while (col.length < BOARD_ROWS) col.unshift(null);
    col.forEach((v, y) => (game.grid[y][x] = v));
  }
}

// Склеенная кремом или окаменевшая клетка: приставка и сама клетка.
// Пока в оболочке, ни в цветной взрыв, ни в радугу не идёт
const GLUE = 'gl',
  STONE = 'pt';
export const glued = (c: string) => GLUE + c;
export const petrified = (c: string) => STONE + c;
export const isPetrified = (c: Cell) => !!c?.startsWith(STONE);
export const unwrapped = (c: Cell) => (c?.startsWith(GLUE) || isPetrified(c) ? c!.slice(GLUE.length) : null);

// крем, бомбу, кристалл, живые и уже завёрнутые блоки не трогает
export const canWrap = (c: Cell) =>
  !!c && (c === 'junk' || c === 'stone' || c.startsWith('rb') || isColor(c));

// что останется от клетки в собранном ряду: кристалл, крем, склеенные и каменные уходят только со второго раза
export const afterRow = (c: Cell) => (c === 'hard' ? 'crack' : c === 'cream' ? 'crumb' : unwrapped(c));

// группы соседних клеток одного цвета
export function clusters() {
  const seen = new Set<number>(),
    groups: Point[][] = [];
  for (let y = 0; y < BOARD_ROWS; y++)
    for (let x = 0; x < BOARD_COLUMNS; x++) {
      const color = game.grid[y][x];
      if (!isColor(color) || seen.has(y * BOARD_COLUMNS + x)) continue;
      const group: Point[] = [],
        stack: Point[] = [[x, y]];
      seen.add(y * BOARD_COLUMNS + x);
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        group.push([cx, cy]);
        for (const [nx_, ny] of [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ])
          if (
            nx_ >= 0 &&
            nx_ < BOARD_COLUMNS &&
            game.grid[ny]?.[nx_] === color &&
            !seen.has(ny * BOARD_COLUMNS + nx_)
          ) {
            seen.add(ny * BOARD_COLUMNS + nx_);
            stack.push([nx_, ny]);
          }
      }
      groups.push(group);
    }
  return groups;
}

export const cellsWhere = (test: (c: Cell, x: number, y: number) => unknown) =>
  game.grid.flatMap((r, y) =>
    r.map((c, x): Point | null => (test(c, x, y) ? [x, y] : null)).filter(cell => cell !== null),
  );

// цвета от самого частого к самому редкому; skip: какие ряды не считать
export function colorsByCount(skip: number[] = []) {
  const count = (c: string) =>
    game.grid.reduce((s, r, y) => s + (skip.includes(y) ? 0 : r.filter(v => v === c).length), 0);
  return [...COLORS].sort((a, b) => count(b) - count(a));
}
export const commonColor = (skip: number[]) => colorsByCount(skip)[0];

// клетки вместе со всеми занятыми соседями
export function withNeighbours(list: Point[]) {
  const near = new Set(
    list.flatMap(([x, y]) =>
      [
        [x, y],
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ].map(([a, b]) => a + ',' + b),
    ),
  );
  return cellsWhere((c, x, y) => c && near.has(x + ',' + y));
}

// дырка мусорного ряда, который лежит в самом низу; null, если там не мусор или дырку уже закрыли
function lastHole() {
  const bottom = game.grid.at(-1)!, // не по номеру: верхний ряд к этому моменту уже могли убрать
    hole = bottom.indexOf(null);
  return hole >= 0 && bottom.includes('junk') ? hole : null;
}

// мусорный ряд с одной дыркой; с «Молью» она встаёт под дырку прошлого ряда
export function junkRow() {
  const random = shuffle([...Array(BOARD_COLUMNS).keys()])[0],
    hole = (perk('holey') ? lastHole() : null) ?? random;
  return Array.from({ length: BOARD_COLUMNS }, (_, x) => (x === hole ? null : 'junk'));
}

// верхний занятый ряд, BOARD_ROWS если поле пусто
export const topRow = () => {
  const y = game.grid.findIndex(r => r.some(Boolean));
  return y < 0 ? BOARD_ROWS : y;
};

// верхняя занятая клетка столбца, BOARD_ROWS если он пуст
export const topOf = (col: number) => {
  const y = game.grid.findIndex(r => r[col]);
  return y < 0 ? BOARD_ROWS : y;
};

// положить клетку сверху на столбец
export function dropCell(col: number, value: Cell) {
  const y = topOf(col) - 1;
  if (y >= 0) game.grid[y][col] = value;
}
