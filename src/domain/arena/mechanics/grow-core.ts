/** рост ядра: новое тело поглощает блоки, на месте которых оказалось */
import { type ArenaField, rectCells, takeBlocks } from '../field';
import { type Core, placeCore } from './core-body';

export const grownCore = ({ x, y, size }: Core, by: number): Core => ({
  x: x - by,
  y: y - by,
  size: size + 2 * by,
});

// by: клеток в каждую сторону
export function growCore(field: ArenaField, from: Core, by: number) {
  const core = grownCore(from, by),
    absorbed = takeBlocks(field, rectCells(core.x, core.y, core.size, core.size));
  placeCore(field, core);
  return { core, absorbed };
}
