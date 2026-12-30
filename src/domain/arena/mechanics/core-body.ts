/** ядро: квадратное тело посреди поля, его грани, углы и контур вокруг */
import type { Point } from '../../types';
import type { Direction } from '../direction';
import { type ArenaField, rectCells, setBody } from '../field';

export interface Core {
  x: number; // левая верхняя клетка
  y: number;
  size: number;
}

export const placeCore = (field: ArenaField, { x, y, size }: Core) =>
  setBody(field, rectCells(x, y, size, size));

// Грань называем полётом, которым в неё попадают: 'down' это верхняя. Клетки слева направо или сверху вниз
export function faceCells({ x, y, size }: Core, dir: Direction): Point[] {
  const line = Array.from({ length: size }, (_, i) => i);
  if (dir === 'down') return line.map(i => [x + i, y - 1]);
  if (dir === 'up') return line.map(i => [x + i, y + size]);
  if (dir === 'right') return line.map(i => [x - 1, y + i]);
  return line.map(i => [x + size, y + i]);
}

export const cornerCells = ({ x, y, size }: Core): Point[] => [
  [x - 1, y - 1],
  [x + size, y - 1],
  [x + size, y + size],
  [x - 1, y + size],
];

// весь контур по часовой стрелке от левого верхнего угла
export function shellCells(core: Core): Point[] {
  const [leftTop, rightTop, rightBottom, leftBottom] = cornerCells(core);
  return [
    leftTop,
    ...faceCells(core, 'down'),
    rightTop,
    ...faceCells(core, 'left'),
    rightBottom,
    ...faceCells(core, 'up').reverse(),
    leftBottom,
    ...faceCells(core, 'right').reverse(),
  ];
}
