/** готовые грани ядра: заполнены и ждут разрядки */
import { DIRECTIONS } from '../direction';
import { type ArenaField, blockAt } from '../field';
import { type Core, faceCells } from './core-body';

export const readyFaces = (field: ArenaField, core: Core) =>
  DIRECTIONS.filter(dir => faceCells(core, dir).every(([x, y]) => blockAt(field, x, y)));
