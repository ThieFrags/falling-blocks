/** поле: клетки, группы, столбцы */
import type { Cell, Point } from '../types';
import { shuffle } from '../common/random';
import { COLORS, isColor } from '../config/rules';
import { game } from '../state/state';
import { perk } from '../rules/perks';

// убрать клетки: всё, что было над ними в тех же столбцах, падает вниз
export function removeCells(list: Point[]) {
  const gone = new Set(list.map(([x, y]) => y * 10 + x));
  for (let x = 0; x < 10; x++) {
    const col: Cell[] = [];
    for (let y = 0; y < 20; y++) if (!gone.has(y * 10 + x)) col.push(game.grid[y][x]);
    while (col.length < 20) col.unshift(null);
    col.forEach((v, y) => (game.grid[y][x] = v));
  }
}

// группы соседних клеток одного цвета
export function clusters() {
  const seen = new Set<number>(),
    groups: Point[][] = [];
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 10; x++) {
      const color = game.grid[y][x];
      if (!isColor(color) || seen.has(y * 10 + x)) continue;
      const group: Point[] = [],
        stack: Point[] = [[x, y]];
      seen.add(y * 10 + x);
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        group.push([cx, cy]);
        for (const [nx_, ny] of [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ])
          if (nx_ >= 0 && nx_ < 10 && game.grid[ny]?.[nx_] === color && !seen.has(ny * 10 + nx_)) {
            seen.add(ny * 10 + nx_);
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

export function commonColor(skip: number[]) {
  const count = (c: string) =>
    game.grid.reduce((s, r, y) => s + (skip.includes(y) ? 0 : r.filter(v => v === c).length), 0);
  return COLORS.reduce((best_, c) => (count(c) > count(best_) ? c : best_), COLORS[0]);
}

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

// мусорный ряд с дырками
export function junkRow() {
  const holes = shuffle([...Array(10).keys()]).slice(0, 1 + perk('holey'));
  return Array.from({ length: 10 }, (_, x) => (holes.includes(x) ? null : 'junk'));
}

// верхний занятый ряд, 20 если поле пусто
export const topRow = () => {
  const y = game.grid.findIndex(r => r.some(Boolean));
  return y < 0 ? 20 : y;
};

// верхняя занятая клетка столбца, 20 если он пуст
export const topOf = (col: number) => {
  const y = game.grid.findIndex(r => r[col]);
  return y < 0 ? 20 : y;
};

// положить клетку сверху на столбец
export function dropCell(col: number, value: Cell) {
  const y = topOf(col) - 1;
  if (y >= 0) game.grid[y][col] = value;
}
