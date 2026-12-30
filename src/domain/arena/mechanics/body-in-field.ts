/** тело босса в поле: прямоугольник с наростами, служит опорой и занимает клетки */
import type { Point } from '../../types';
import { type Direction, isSideways } from '../direction';
import { type ArenaField, rectCells, setBody } from '../field';

export interface FieldBody {
  x: number; // левый верхний угол без наростов
  y: number;
  width: number;
  height: number;
  growths: Point[]; // лишние клетки, отсчёт от того же угла: переезжают вместе с телом
}

export const bodyCells = ({ x, y, width, height, growths }: FieldBody): Point[] => [
  ...rectCells(x, y, width, height),
  ...growths.map(([dx, dy]): Point => [x + dx, y + dy]),
];

// записать тело в поле; блоки под ним не проверяет, для этого freeSpots
export const standBody = (field: ArenaField, body: FieldBody) => setBody(field, bodyCells(body));

export const bodyCenter = ({ x, y, width, height }: FieldBody): Point => [
  x + (width - 1) / 2,
  y + (height - 1) / 2,
];

// клетки вплотную к боку, слева направо или сверху вниз; могут оказаться и за краем поля
export function sideCells({ x, y, width, height }: FieldBody, side: Direction): Point[] {
  if (isSideways(side)) return rectCells(side === 'left' ? x - 1 : x + width, y, 1, height);
  return rectCells(x, side === 'up' ? y - 1 : y + height, width, 1);
}

export const sideMiddle = (body: FieldBody, side: Direction): Point => {
  const cells = sideCells(body, side);
  return cells[cells.length >> 1];
};
