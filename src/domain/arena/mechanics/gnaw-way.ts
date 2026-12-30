/** прогрызть путь: пока до цели нельзя довести фигуру, съедает ближайшие к ней блоки */
import type { Point } from '../../types';
import type { ArenaField, PlacedBlock } from '../field';
import { type BiteRules, biteBlocks } from './bite-blocks';

export interface GnawRules extends BiteRules {
  tries: number; // сколько раз откусить, прежде чем сдаться
}

// isOpen спрашивает о поле после каждого укуса. Возвращает съеденное; путь мог так и не открыться
export function gnawWay(
  field: ArenaField,
  target: Point,
  { tries, ...bite }: GnawRules,
  isOpen: () => boolean,
) {
  const eaten: PlacedBlock[] = [];
  for (let i = 0; i < tries && !isOpen(); i++) eaten.push(...biteBlocks(field, target, bite));
  return eaten;
}
