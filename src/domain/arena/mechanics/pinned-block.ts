/** залипший блок: выбрать заранее, удержать на месте, потом отпустить */
import type { Point } from '../../types';
import { shuffle } from '../../common/random';
import { type Direction, vectorOf } from '../direction';
import { type ArenaField, type Block, type MovedBlock, blocksWhere, isFree } from '../field';

// Блок помним сам, а не его клетку: ряды под ним могут исчезнуть, и он сдвинется вместе с полем
export interface Pin {
  block: Block;
  isStuck: boolean; // false: только отмечен
}

export function placeOf(field: ArenaField, block: Block): Point | null {
  const spot = blocksWhere(field, b => b === block)[0];
  return spot ? [spot.x, spot.y] : null;
}

// Случайный блок из тех, с которыми бой можно продолжать; null: такого нет, залипания не будет
export function choosePin(field: ArenaField, isSafe: (block: Block) => boolean): Pin | null {
  const blocks = field.blocks.flat().filter(block => block !== null);
  const block = shuffle(blocks).find(isSafe);
  return block ? { block, isStuck: false } : null;
}

// Куда долетит отпущенный блок
export function flightEnd(field: ArenaField, [x, y]: Point, dir: Direction): Point {
  const [dx, dy] = vectorOf(dir);
  while (isFree(field, x + dx, y + dy)) [x, y] = [x + dx, y + dy];
  return [x, y];
}

// Блок летит один, пока не упрётся
export function letGo(field: ArenaField, from: Point, dir: Direction): MovedBlock {
  const [fromX, fromY] = from,
    [x, y] = flightEnd(field, from, dir),
    block = field.blocks[fromY][fromX]!;
  field.blocks[fromY][fromX] = null;
  field.blocks[y][x] = block;
  return { ...block, x, y, fromX, fromY };
}
