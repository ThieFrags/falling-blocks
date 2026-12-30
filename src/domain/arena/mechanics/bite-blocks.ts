/** укус: ближайшие к точке блоки исчезают, остальные стоят на месте */
import type { Point } from '../../types';
import { type ArenaField, type PlacedBlock, blocksWhere, takeBlocks } from '../field';

export interface BiteRules {
  cells: number;
  reach: number; // дальше не дотянется
}

export function nearestBlocks(field: ArenaField, [x, y]: Point, { cells, reach }: BiteRules): Point[] {
  const far = (block: PlacedBlock) => Math.hypot(block.x - x, block.y - y);
  return blocksWhere(field, () => true)
    .filter(block => far(block) <= reach)
    .sort((a, b) => far(a) - far(b))
    .slice(0, cells)
    .map((block): Point => [block.x, block.y]);
}

export const biteBlocks = (field: ArenaField, from: Point, rules: BiteRules) =>
  takeBlocks(field, nearestBlocks(field, from, rules));
