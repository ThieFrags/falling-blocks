/** притяжение к ядру: рывок всех блоков, съезд столбиков над гранью, снос летящей фигуры к середине */
import type { Point } from '../../types';
import { type Direction, isSideways, opposite, vectorOf } from '../direction';
import { type ArenaField, type MovedBlock, blockAt, blocksWhere, cellIndex, isFree } from '../field';
import { type Flyer, flyerCells, shift } from '../flight';
import { type Core, faceCells } from './core-body';

const indexesOf = (field: ArenaField, cells: Point[]) =>
  new Set(cells.map(([x, y]) => cellIndex(field, x, y)));

// насколько клетка в стороне от ядра по каждой оси; 0: прямо напротив грани
function offsets({ x: left, y: top, size }: Core, [x, y]: Point): Point {
  const aside = (v: number, start: number) => Math.max(start - v, v - (start + size - 1), 0);
  return [aside(x, left), aside(y, top)];
}

// Шаги к ядру, лучший первым. Напротив грани только к ней, у угла по той оси, где дальше.
// Дойдя до полосы вдоль края ядра, блок из угла в чужую грань не сворачивает
function stepsInward(core: Core, [x, y]: Point): Point[] {
  const [across, along] = offsets(core, [x, y]);
  const byX: Point = [x < core.x ? 1 : -1, 0],
    byY: Point = [0, y < core.y ? 1 : -1];
  const canX = across > (along ? 1 : 0),
    canY = along > (across ? 1 : 0);
  const order = across > along ? [canX && byX, canY && byY] : [canY && byY, canX && byX];
  return order.filter(step => step !== false);
}

// Все блоки едут к ядру не дальше чем на cells клеток, каждый сам по себе.
// Ближние первыми: они освобождают место дальним
export function pullIn(field: ArenaField, core: Core, cells: number, busy: Point[] = []): MovedBlock[] {
  const closed = indexesOf(field, busy);
  const isOpen = (x: number, y: number) => isFree(field, x, y) && !closed.has(cellIndex(field, x, y));
  const far = ({ x, y }: { x: number; y: number }) => Math.max(...offsets(core, [x, y]));
  const moves: MovedBlock[] = [];
  for (const block of blocksWhere(field, () => true).sort((a, b) => far(a) - far(b))) {
    let { x, y } = block;
    for (let i = 0; i < cells; i++) {
      const step = stepsInward(core, [x, y]).find(([dx, dy]) => isOpen(x + dx, y + dy));
      if (!step) break;
      moveBlock(field, [x, y], step);
      x += step[0];
      y += step[1];
    }
    if (x !== block.x || y !== block.y) moves.push({ ...block, x, y, fromX: block.x, fromY: block.y });
  }
  return moves;
}

// столбики над одной гранью сдвигаются к ней на клетку, пустоты внутри них остаются
export function slideFace(field: ArenaField, core: Core, dir: Direction, busy: Point[] = []): MovedBlock[] {
  const closed = indexesOf(field, busy),
    [dx, dy] = vectorOf(opposite(dir)),
    moves: MovedBlock[] = [];
  for (const [x0, y0] of faceCells(core, dir))
    for (let [x, y] = [x0, y0]; field.blocks[y + dy]?.[x + dx] !== undefined; x += dx, y += dy) {
      const block = blockAt(field, x + dx, y + dy);
      if (!block || !isFree(field, x, y) || closed.has(cellIndex(field, x, y))) continue;
      moveBlock(field, [x + dx, y + dy], vectorOf(dir));
      moves.push({ ...block, x, y, fromX: x + dx, fromY: y + dy });
    }
  return moves;
}

function moveBlock(field: ArenaField, [x, y]: Point, [dx, dy]: Point) {
  field.blocks[y + dy][x + dx] = field.blocks[y][x];
  field.blocks[y][x] = null;
}

// Снести летящую фигуру на клетку к середине грани; false: уже там или мешают блоки
export function driftToAxis(field: ArenaField, core: Core, flyer: Flyer) {
  const axis = isSideways(flyer.dir) ? 1 : 0;
  const line = flyerCells(flyer).map(cell => cell[axis]);
  const middle = (Math.min(...line) + Math.max(...line)) / 2,
    aim = (axis ? core.y : core.x) + (core.size - 1) / 2;
  if (Math.abs(aim - middle) < 1) return false;
  return shift(field, flyer, Math.sign(aim - middle));
}
