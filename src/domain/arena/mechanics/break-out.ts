/** побег: тело, вырываясь, разбивает фигуры вплотную к своим бокам; остальные стоят на месте */
import type { Point } from '../../types';
import { type Direction, isSideways, vectorOf } from '../direction';
import { type ArenaField, type PlacedBlock, NO_PIECE, blocksWhere, takeBlocks } from '../field';
import { type FieldBody, sideMiddle } from './body-in-field';

export interface BreakOutRules {
  sides: readonly Direction[]; // куда рвётся: вниз обычно незачем, там будет яма
  perSide: number; // сколько ближайших блоков заденет с каждого бока
  reach: number; // не дальше скольких клеток от середины бока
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

// Фигура разлетается целиком, даже если задета одной клеткой: иначе в воздухе висели бы обломки
export function breakOutCells(field: ArenaField, body: FieldBody, rules: BreakOutRules): Point[] {
  const blocks = blocksWhere(field, () => true);
  const hit = rules.sides.flatMap(side => {
    const [x, y] = sideMiddle(body, side),
      far = (block: PlacedBlock) => Math.hypot(block.x - x, block.y - y);
    return blocks
      .filter(block => isFacing(body, side, block) && far(block) <= rules.reach)
      .sort((a, b) => far(a) - far(b))
      .slice(0, rules.perSide);
  });
  const pieces = new Set(hit.map(block => block.piece).filter(piece => piece !== NO_PIECE));
  return blocks
    .filter(block => hit.includes(block) || pieces.has(block.piece))
    .map((block): Point => [block.x, block.y]);
}

export const breakOut = (field: ArenaField, body: FieldBody, rules: BreakOutRules) =>
  takeBlocks(field, breakOutCells(field, body, rules));
