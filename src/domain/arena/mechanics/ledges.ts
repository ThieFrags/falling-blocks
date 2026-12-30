/** тонкие опоры между клетками: построить, сдвинуть вбок, убрать; уложенную фигуру они не режут */
import type { Point } from '../../types';
import { type ArenaField, NO_PIECE, blockAt, cellIndex, isFree, isInside } from '../field';
import { type Flyer, flyerCells } from '../flight';

// Опора хранится клетками, под которыми она проходит: снизу до них не дойти, сверху на них стоят
export const deckCells = (x: number, row: number, width: number): Point[] =>
  Array.from({ length: width }, (_, i) => [x + i, row]);

// под клеткой продолжается та же фигура: опора прошла бы сквозь неё
export function wouldCutPiece(field: ArenaField, [x, y]: Point) {
  const above = blockAt(field, x, y),
    below = blockAt(field, x, y + 1);
  return above !== null && above.piece !== NO_PIECE && above.piece === below?.piece;
}

// Построить; там, где стоит фигура насквозь, опоры не будет. Возвращает то, что получилось
export function addLedges(field: ArenaField, cells: Point[]): Point[] {
  const built = cells.filter(([x, y]) => isInside(field, x, y) && !wouldCutPiece(field, [x, y]));
  for (const [x, y] of built) field.ledges.add(cellIndex(field, x, y));
  return built;
}

export function removeLedges(field: ArenaField, cells: Point[]) {
  for (const [x, y] of cells) field.ledges.delete(cellIndex(field, x, y));
}

// Увезти вбок, блоки остаются в своих столбцах. Что ушло за край поля, скрылось в стене
export function slideLedges(field: ArenaField, cells: Point[], dx: number): Point[] {
  removeLedges(field, cells);
  return addLedges(
    field,
    cells.map(([x, y]): Point => [x + dx, y]),
  );
}

// Самый широкий проход сверху до ряда row мимо опоры, в клетках
export function widestPassage(field: ArenaField, cells: Point[], row: number) {
  const covered = new Set(cells.map(([x]) => x));
  let widest = 0,
    run = 0;
  for (let x = 0; x < field.width; x++) {
    const isOpen =
      !covered.has(x) && Array.from({ length: row + 1 }, (_, y) => y).every(y => isFree(field, x, y));
    run = isOpen ? run + 1 : 0;
    widest = Math.max(widest, run);
  }
  return widest;
}

// Опора проходит прямо сквозь летящую фигуру. Падая, фигура так не встанет, а сдвигом вбок или поворотом может
export function isPierced(field: ArenaField, flyer: Flyer) {
  const cells = flyerCells(flyer),
    taken = new Set(cells.map(([x, y]) => cellIndex(field, x, y)));
  return cells.some(
    ([x, y]) =>
      isInside(field, x, y) &&
      field.ledges.has(cellIndex(field, x, y)) &&
      taken.has(cellIndex(field, x, y + 1)),
  );
}
