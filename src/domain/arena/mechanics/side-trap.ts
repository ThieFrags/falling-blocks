/** ловушка: по метке у каждого из четырёх боков, все закрыты блоками, полом или стеной: пойман */
// Проверять сразу после укладки, до очистки рядов: удачный ряд не должен отменять поимку
import type { Point } from '../../types';
import { DIRECTIONS, type Direction } from '../direction';
import { type ArenaField, isFree } from '../field';
import { type FieldBody, sideMiddle } from './body-in-field';

export interface TrapMark {
  side: Direction;
  cell: Point; // может быть за краем поля
  isShut: boolean;
}

export const trapMarks = (field: ArenaField, body: FieldBody): TrapMark[] =>
  DIRECTIONS.map(side => {
    const cell = sideMiddle(body, side);
    // место, куда тело только собирается, может пересекаться с нынешним: тогда метка закрыта
    return { side, cell, isShut: !isFree(field, cell[0], cell[1]) };
  });

// Последний открытый бок ещё можно заткнуть чем-то другим: остальные три уже закрыты
export const isCaughtExcept = (field: ArenaField, body: FieldBody, side: Direction) =>
  trapMarks(field, body).every(mark => mark.isShut || mark.side === side);

export const isCaught = (field: ArenaField, body: FieldBody) =>
  trapMarks(field, body).every(mark => mark.isShut);
