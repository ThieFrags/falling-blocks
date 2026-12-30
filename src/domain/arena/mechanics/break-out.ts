/** побег: тело, вырываясь, разбивает ближайшие блоки напротив своих боков; остальные стоят на месте */
import type { Point } from '../../types';
import { type Direction, isSideways, vectorOf } from '../direction';
import { type ArenaField, type PlacedBlock, blocksWhere, takeBlocks } from '../field';
import { type FieldBody, sideMiddle } from './body-in-field';

export interface BreakOutRules {
  sides: readonly Direction[]; // куда рвётся: вниз обычно незачем, там будет яма
  perSide: number; // сколько блоков разобьёт с каждого бока
}

// напротив бока: над головой только столбцы тела, сбоку только его ряды
function isFacing({ x, y, width, height }: FieldBody, side: Direction, block: PlacedBlock) {
  const [dx, dy] = vectorOf(side),
    isAhead = dx
      ? dx * (block.x - x - (dx > 0 ? width - 1 : 0)) > 0
      : dy * (block.y - y - (dy > 0 ? height - 1 : 0)) > 0;
  return isSideways(side)
    ? isAhead && block.y >= y && block.y < y + height
    : isAhead && block.x >= x && block.x < x + width;
}

export const breakOutCells = (field: ArenaField, body: FieldBody, { sides, perSide }: BreakOutRules) =>
  sides.flatMap(side => {
    const [x, y] = sideMiddle(body, side),
      far = (block: PlacedBlock) => Math.hypot(block.x - x, block.y - y);
    return blocksWhere(field, () => true)
      .filter(block => isFacing(body, side, block))
      .sort((a, b) => far(a) - far(b))
      .slice(0, perSide)
      .map((block): Point => [block.x, block.y]);
  });

export const breakOut = (field: ArenaField, body: FieldBody, rules: BreakOutRules) =>
  takeBlocks(field, breakOutCells(field, body, rules));
