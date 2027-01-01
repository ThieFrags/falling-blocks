/** желе: уложенные блоки протекают в самые глубокие пустоты своих столбцов */
import type { Point } from '../../types';
import { type Direction, vectorOf } from '../direction';
import { type ArenaField, blockAt, isBody, isFree, isInside } from '../field';

// Возвращает, где блоки оказались, и сколько пустот под ними закрылось
export function sinkBlocks(
  field: ArenaField,
  cells: Point[],
  dir: Direction,
  isBusy: (cell: Point) => boolean = () => false,
) {
  const [dx, dy] = vectorOf(dir);
  let sunk = 0;
  // нижние первыми: верхние лягут на них
  const order = [...cells].sort((a, b) => (b[0] - a[0]) * dx + (b[1] - a[1]) * dy);
  const places = order.map(([x, y]): Point => {
    let to: Point | null = null,
      isCovered = false; // по пути был блок, значит это дырка, а не просто место ниже
    for (
      let cell: Point = [x + dx, y + dy];
      isInside(field, ...cell) && !isBody(field, ...cell);
      cell = [cell[0] + dx, cell[1] + dy]
    ) {
      if (isFree(field, ...cell) && !isBusy(cell)) to = cell;
      else if (to === null) isCovered = true;
    }
    if (!to) return [x, y];
    if (isCovered) sunk++;
    field.blocks[to[1]][to[0]] = blockAt(field, x, y);
    field.blocks[y][x] = null;
    return to;
  });
  return { places, sunk };
}
