/** готовые грани ядра: заполнены и ждут разрядки; разрядка и съезд того, что стояло над ними */
import type { Point } from '../../types';
import { DIRECTIONS, type Direction } from '../direction';
import { type ArenaField, type MovedBlock, blockAt, takeBlocks } from '../field';
import { type Core, faceCells } from './core-body';
import { slideFace } from './pull-in';

export const readyFaces = (field: ArenaField, core: Core) =>
  DIRECTIONS.filter(dir => faceCells(core, dir).every(([x, y]) => blockAt(field, x, y)));

// Убрать всё, что лежит вплотную к граням, даже если грань не полна. isSliding: столбики над ней съедут
// на клетку. busy: клетки летящей фигуры, туда ничего не въедет
export function emptyFaces(
  field: ArenaField,
  core: Core,
  dirs: Direction[],
  { isSliding = true, busy = [] as Point[] } = {},
) {
  const faces = dirs.map(dir => ({ dir, blocks: takeBlocks(field, faceCells(core, dir)) }));
  const moves: MovedBlock[] = isSliding ? dirs.flatMap(dir => slideFace(field, core, dir, busy)) : [];
  return { faces, moves };
}
