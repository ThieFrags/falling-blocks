/** падение в заранее отмеченные столбцы: мусор, осколки, выплюнутые части фигур */
import type { Point } from '../../types';
import { shuffle } from '../../common/random';
import { type ArenaField, type PlacedBlock, NO_PIECE, isFree, putBlock } from '../field';

// Столбец известен заранее, а высота нет: пока падает, поле ещё изменится
export interface ColumnDrop {
  shape: Point[]; // от левого верхнего угла
  look: string;
  x: number; // столбец левого края
}

const widthOf = (shape: Point[]) => Math.max(...shape.map(([x]) => x)) + 1;

// Раздать частям случайные столбцы. Пока хватает места, друг над другом не падают
export function scatterDrops(field: ArenaField, parts: Omit<ColumnDrop, 'x'>[]): ColumnDrop[] {
  const taken = new Set<number>();
  return parts.map(part => {
    const width = widthOf(part.shape),
      columns = shuffle(Array.from({ length: field.width - width + 1 }, (_, x) => x)),
      under = (x: number) => Array.from({ length: width }, (_, i) => x + i),
      x = columns.find(left => under(left).every(column => !taken.has(column))) ?? columns[0];
    for (const column of under(x)) taken.add(column);
    return { ...part, x };
  });
}

// Где части лягут, если уронить их прямо сейчас, по очереди. Что не влезает ниже topRows, пропадает
export function landDrops(field: ArenaField, drops: ColumnDrop[], topRows: number): PlacedBlock[][] {
  const landed: PlacedBlock[][] = [];
  const isOpen = (x: number, y: number) =>
    y < 0 || (isFree(field, x, y) && !landed.some(part => part.some(b => b.x === x && b.y === y)));
  for (const { shape, look, x } of drops) {
    let top = -field.height;
    while (shape.every(([dx, dy]) => isOpen(x + dx, top + dy + 1))) top++;
    const part = shape.map(([dx, dy]) => ({ x: x + dx, y: top + dy, look, piece: NO_PIECE }));
    if (part.every(block => block.y >= topRows)) landed.push(part);
  }
  return landed;
}

export const placeDrops = (field: ArenaField, landed: PlacedBlock[][]) => {
  for (const { x, y, look, piece } of landed.flat()) putBlock(field, [x, y], look, piece);
};
