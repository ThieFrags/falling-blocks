/** пролёт мимо: фигура долетела до дальнего края и ничего не коснулась */
import type { Point } from '../../types';
import { DIRECTIONS, vectorOf } from '../direction';
import { type ArenaField, blockAt, cellIndex, isBody } from '../field';

// cells: клетки уже уложенной фигуры
export function isFlyBy(field: ArenaField, cells: Point[]) {
  const own = new Set(cells.map(([x, y]) => cellIndex(field, x, y)));
  return cells.every(([x, y]) =>
    DIRECTIONS.map(vectorOf).every(([dx, dy]) => {
      const [i, j] = [x + dx, y + dy];
      return !isBody(field, i, j) && (!blockAt(field, i, j) || own.has(cellIndex(field, i, j)));
    }),
  );
}
