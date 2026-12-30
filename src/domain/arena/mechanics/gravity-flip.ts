/** переворот гравитации: постройка целиком улетает к другой стене, расстояния между блоками те же */
import type { Point } from '../../types';
import { type Direction, vectorOf } from '../direction';
import {
  type ArenaField,
  type Block,
  type MovedBlock,
  blockAt,
  blocksWhere,
  isBody,
  isInside,
} from '../field';

export interface Flip {
  to: Direction;
  distance: number; // на сколько клеток сдвинулась вся постройка
  moves: MovedBlock[];
  touching: Point[]; // какие из них упёрлись: в стену, в тело босса или в закреплённый блок
}

// held: закреплённые блоки, они остаются на месте и держат остальных
function isWall(field: ArenaField, x: number, y: number, held: Block[]) {
  if (!isInside(field, x, y) || isBody(field, x, y)) return true;
  const block = blockAt(field, x, y);
  return block !== null && held.includes(block);
}

// сколько клеток пролетит постройка до первого столкновения; соседи по постройке друг другу не мешают
export function flipDistance(field: ArenaField, to: Direction, held: Block[] = []) {
  const [dx, dy] = vectorOf(to);
  const ways = blocksWhere(field, block => !held.includes(block)).map(({ x, y }) => {
    let steps = 0;
    while (!isWall(field, x + dx * (steps + 1), y + dy * (steps + 1), held)) steps++;
    return steps;
  });
  return ways.length ? Math.min(...ways) : 0;
}

export function flipStructure(field: ArenaField, to: Direction, held: Block[] = []): Flip {
  const [dx, dy] = vectorOf(to),
    distance = flipDistance(field, to, held);
  // сами блоки те же: кто следит за одним из них, найдёт его на новом месте
  const flying = blocksWhere(field, block => !held.includes(block)).map(({ x, y }) => ({
    fromX: x,
    fromY: y,
    x: x + dx * distance,
    y: y + dy * distance,
    block: blockAt(field, x, y)!,
  }));
  for (const { fromX, fromY } of flying) field.blocks[fromY][fromX] = null;
  for (const { x, y, block } of flying) field.blocks[y][x] = block;
  return {
    to,
    distance,
    moves: flying.map(({ block, ...move }) => ({ ...block, ...move })),
    touching: flying
      .filter(({ x, y }) => isWall(field, x + dx, y + dy, held))
      .map(({ x, y }): Point => [x, y]),
  };
}
