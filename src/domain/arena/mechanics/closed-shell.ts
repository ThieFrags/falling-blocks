/** замкнутая оболочка: заняты все клетки вокруг ядра любого размера, взрыв забирает только их */
import { type ArenaField, blockAt, takeBlocks } from '../field';
import { type Core, shellCells } from './core-body';

export const isShellClosed = (field: ArenaField, core: Core) =>
  shellCells(core).every(([x, y]) => blockAt(field, x, y));

export const burstShell = (field: ArenaField, core: Core) => takeBlocks(field, shellCells(core));
