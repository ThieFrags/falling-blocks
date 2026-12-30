/** дырки по направлению гравитации: найти и забить мусором */
import type { Point } from '../../types';
import { type Direction, DIRECTIONS, opposite, vectorOf } from '../direction';
import { type ArenaField, blockAt, cellIndex, isFree, isInside, putBlock } from '../field';

// covered: пустая клетка, над которой против падения есть блок. Открытый колодец не дырка.
// enclosed: только полость, куда с края входа нет пути, даже боком
export type HoleKind = 'covered' | 'enclosed';

const freeCells = (field: ArenaField): Point[] =>
  field.blocks.flatMap((row, y) => row.flatMap((_, x): Point[] => (isFree(field, x, y) ? [[x, y]] : [])));

function isCovered(field: ArenaField, [x, y]: Point, dir: Direction) {
  const [dx, dy] = vectorOf(opposite(dir));
  for (let [i, j] = [x + dx, y + dy]; isInside(field, i, j); i += dx, j += dy)
    if (blockAt(field, i, j)) return true;
  return false;
}

// куда можно попасть со стороны входа, двигаясь по свободным клеткам
function reachable(field: ArenaField, dir: Direction) {
  const [dx, dy] = vectorOf(opposite(dir));
  const seen = new Set<number>(),
    queue = freeCells(field).filter(([x, y]) => !isInside(field, x + dx, y + dy));
  for (const [x, y] of queue) seen.add(cellIndex(field, x, y));
  // очередь растёт, пока мы её обходим
  for (const [x, y] of queue)
    for (const side of DIRECTIONS) {
      const [sx, sy] = vectorOf(side),
        next: Point = [x + sx, y + sy];
      if (!isFree(field, ...next) || seen.has(cellIndex(field, ...next))) continue;
      seen.add(cellIndex(field, ...next));
      queue.push(next);
    }
  return seen;
}

export function findHoles(field: ArenaField, dir: Direction, kind: HoleKind = 'covered'): Point[] {
  if (kind === 'covered') return freeCells(field).filter(cell => isCovered(field, cell, dir));
  const open = reachable(field, dir);
  return freeCells(field).filter(([x, y]) => !open.has(cellIndex(field, x, y)));
}

export function fillHoles(field: ArenaField, holes: Point[], look: string) {
  for (const hole of holes) putBlock(field, hole, look);
}
