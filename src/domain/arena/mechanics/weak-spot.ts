/** уязвимая точка: пустая клетка у грани ядра, до которой можно долететь по прямой */
import { randomInt } from '../../common/random';
import type { Point } from '../../types';
import { type Direction, opposite, vectorOf } from '../direction';
import { type ArenaField, blockAt, isFree, isInside } from '../field';
import { type Core, faceCells } from './core-body';

export interface Spot {
  cell: Point;
  dir: Direction; // на какой грани
}

function isLaneClear(field: ArenaField, [x, y]: Point, dir: Direction) {
  const [dx, dy] = vectorOf(opposite(dir));
  for (; isInside(field, x, y); x += dx, y += dy) if (!isFree(field, x, y)) return false;
  return true;
}

// dirs: откуда скоро прилетят фигуры. null: подходящей клетки нет
export function pickSpot(field: ArenaField, core: Core, dirs: Direction[]): Spot | null {
  const open = [...new Set(dirs)].flatMap(dir =>
    faceCells(core, dir)
      .filter(cell => isLaneClear(field, cell, dir))
      .map((cell): Spot => ({ cell, dir })),
  );
  return open.length ? open[randomInt(0, open.length - 1)] : null;
}

export const isSpotHit = (field: ArenaField, { cell: [x, y] }: Spot) => blockAt(field, x, y) !== null;
