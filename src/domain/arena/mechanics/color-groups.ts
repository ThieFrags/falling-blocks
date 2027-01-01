/** группы одного цвета: считаем, но не убираем; посчитанные тускнеют и больше группой не бывают */
import type { Point } from '../../types';
import { COLORS, isColor } from '../../config/shared/piece-shapes';
import { DIRECTIONS, vectorOf } from '../direction';
import { type ArenaField, blockAt, blocksWhere, cellAt, cellIndex } from '../field';

const lookAt = (field: ArenaField, x: number, y: number) => blockAt(field, x, y)?.look ?? null;
const neighbours = ([x, y]: Point) =>
  DIRECTIONS.map((dir): Point => {
    const [dx, dy] = vectorOf(dir);
    return [x + dx, y + dy];
  });

export function colorGroups(field: ArenaField, minCells: number): Point[][] {
  const seen = new Set<number>(),
    groups: Point[][] = [];
  for (const { x, y, look } of blocksWhere(field, block => isColor(block.look))) {
    if (seen.has(cellIndex(field, x, y))) continue;
    const group: Point[] = [[x, y]];
    seen.add(cellIndex(field, x, y));
    // группа растёт, пока мы по ней идём
    for (const cell of group)
      for (const [nx, ny] of neighbours(cell)) {
        if (lookAt(field, nx, ny) !== look || seen.has(cellIndex(field, nx, ny))) continue;
        seen.add(cellIndex(field, nx, ny));
        group.push([nx, ny]);
      }
    if (group.length >= minCells) groups.push(group);
  }
  return groups;
}

// вместе со всеми занятыми соседями
export const withTouching = (field: ArenaField, cells: Point[]): Point[] =>
  [
    ...new Set(
      cells
        .flatMap(cell => [cell, ...neighbours(cell)])
        .filter(([x, y]) => blockAt(field, x, y))
        .map(([x, y]) => cellIndex(field, x, y)),
    ),
  ].map(index => cellAt(field, index));

export const cellsOfLook = (field: ArenaField, look: string): Point[] =>
  blocksWhere(field, block => block.look === look).map(({ x, y }): Point => [x, y]);

// цвета, которых на поле больше всего, впереди; тех, которых нет, в списке нет
export function commonColors(field: ArenaField, cells?: Point[]) {
  const among = cells && new Set(cells.map(([x, y]) => cellIndex(field, x, y))),
    amount = (color: string) =>
      blocksWhere(
        field,
        (block, x, y) => block.look === color && (!among || among.has(cellIndex(field, x, y))),
      ).length;
  return [...new Set(COLORS)]
    .map(color => ({ color, blocks: amount(color) }))
    .filter(({ blocks }) => blocks)
    .sort((a, b) => b.blocks - a.blocks);
}

const DIM_SHARE = 0.5; // сколько своего цвета остаётся
const DIM_BASE = 40; // к какому тёмному тянутся каналы

const HEX = 16;
const dimmed = (color: string) =>
  color.replace(/[\da-f]{2}/gi, pair =>
    Math.round(parseInt(pair, HEX) * DIM_SHARE + DIM_BASE * (1 - DIM_SHARE))
      .toString(HEX)
      .padStart(2, '0'),
  );

// Новый цвет ни одной фигуре не принадлежит, поэтому ни в группу, ни в радугу блок больше не попадёт
export function dimBlocks(field: ArenaField, cells: Point[]) {
  for (const [x, y] of cells) {
    const block = blockAt(field, x, y);
    if (block && isColor(block.look)) block.look = dimmed(block.look);
  }
}
