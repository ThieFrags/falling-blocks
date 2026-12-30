/** поворот всей постройки на четверть вокруг середины квадратного поля */
import type { Point } from '../../types';
import { turnPoint } from '../direction';
import { type ArenaField, type MovedBlock, blocksWhere, cellAt, setBody } from '../field';

type Quarter = 1 | -1; // по часовой или против

export const spinPoint = (size: number, [x, y]: Point, quarter: Quarter): Point =>
  quarter > 0 ? turnPoint([x, y], size) : [y, size - 1 - x];

// блоки и тело босса едут вместе; опоры остаются: они держат только падение вниз
export function spinField(field: ArenaField, quarter: Quarter): MovedBlock[] {
  const moves = blocksWhere(field, () => true).map((block): MovedBlock => {
    const [x, y] = spinPoint(field.width, [block.x, block.y], quarter);
    return { ...block, x, y, fromX: block.x, fromY: block.y };
  });
  for (const row of field.blocks) row.fill(null);
  for (const { x, y, look, piece } of moves) field.blocks[y][x] = { look, piece };
  setBody(
    field,
    [...field.body].map(index => spinPoint(field.width, cellAt(field, index), quarter)),
  );
  return moves;
}
