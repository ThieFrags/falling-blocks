/** части поля со своим притяжением: в них ищем дырки, смыкаем столбцы и собираем блоки в кучу */
import type { Point } from '../../types';
import { type Direction, isSideways, vectorOf } from '../direction';
import {
  type ArenaField,
  type PlacedBlock,
  blockAt,
  cellIndex,
  isBody,
  isFree,
  isInside,
  putBlock,
} from '../field';

export interface Plot {
  dir: Direction; // куда тянет
  lanes: number[]; // какие столбцы, а при полёте вбок ряды
  start: number; // откуда фигуры входят
  isThrough?: boolean; // тело босса столбец не кончает: за ним ещё есть блоки
}

const count = (n: number) => Array.from({ length: n }, (_, i) => i);

export const entryEdge = (field: ArenaField, dir: Direction) =>
  dir === 'down' || dir === 'right' ? 0 : (dir === 'up' ? field.height : field.width) - 1;

export const wholeField = (field: ArenaField, dir: Direction = 'down'): Plot => ({
  dir,
  lanes: count(isSideways(dir) ? field.height : field.width),
  start: entryEdge(field, dir),
});

// клетки столбца от входа до опоры: края поля или тела босса
export function laneCells(field: ArenaField, { dir, start }: Plot, lane: number): Point[] {
  const [dx, dy] = vectorOf(dir),
    cells: Point[] = [];
  let [x, y] = isSideways(dir) ? [start, lane] : [lane, start];
  while (isInside(field, x, y) && !isBody(field, x, y)) {
    cells.push([x, y]);
    [x, y] = [x + dx, y + dy];
  }
  return cells;
}

// столбец по кускам: тело босса делит его на части
function lanePieces(field: ArenaField, plot: Plot, lane: number): Point[][] {
  const { dir, isThrough } = plot;
  if (!isThrough) return [laneCells(field, plot, lane)];
  const [dx, dy] = vectorOf(dir),
    pieces: Point[][] = [[]];
  let [x, y] = isSideways(dir) ? [plot.start, lane] : [lane, plot.start];
  for (; isInside(field, x, y); x += dx, y += dy)
    if (isBody(field, x, y)) pieces.push([]);
    else pieces.at(-1)!.push([x, y]);
  return pieces;
}

const lanesOf = (field: ArenaField, plots: Plot[]) =>
  plots.flatMap(plot => plot.lanes.flatMap(lane => lanePieces(field, plot, lane)));

// пустоты, накрытые блоком, самые глубокие впереди
export const coveredHoles = (field: ArenaField, plots: Plot[]): Point[] =>
  lanesOf(field, plots)
    .flatMap(cells => {
      const top = cells.findIndex(([x, y]) => blockAt(field, x, y));
      return cells
        .map((cell, depth) => ({ cell, depth }))
        .filter(({ cell: [x, y], depth }) => top >= 0 && depth > top && isFree(field, x, y));
    })
    .sort((a, b) => b.depth - a.depth)
    .map(({ cell }) => cell);

// то, что стояло над убранными клетками, опускается на их место
export function closeLanes(field: ArenaField, plots: Plot[], gone: Point[]) {
  const empty = new Set(gone.map(([x, y]) => cellIndex(field, x, y)));
  for (const cells of lanesOf(field, plots))
    cells.forEach(([x, y], i) => {
      if (!empty.has(cellIndex(field, x, y))) return;
      for (let k = i; k >= 0; k--) {
        const [toX, toY] = cells[k],
          above = cells[k - 1];
        field.blocks[toY][toX] = above ? blockAt(field, ...above) : null;
      }
    });
}

// Слои поперёк притяжения, в которых есть блоки: rows ближайших к стене
export function wallLayers(field: ArenaField, { dir }: Plot, rows: number): Point[][] {
  const length = isSideways(dir) ? field.width : field.height,
    isForward = dir === 'down' || dir === 'right';
  return count(rows)
    .map(i => layerCells(field, dir, isForward ? length - 1 - i : i))
    .filter(cells => cells.length);
}

// или первые rows со стороны входа, не дальше тела
export function entryLayers(field: ArenaField, plot: Plot, rows: number): Point[][] {
  const [dx, dy] = vectorOf(plot.dir),
    depth = Math.max(0, ...plot.lanes.map(lane => laneCells(field, plot, lane).length));
  return count(depth)
    .map(i => layerCells(field, plot.dir, plot.start + i * (dx + dy)))
    .filter(cells => cells.length)
    .slice(0, rows);
}

const layerCells = (field: ArenaField, dir: Direction, line: number): Point[] =>
  count(isSideways(dir) ? field.height : field.width)
    .map((i): Point => (isSideways(dir) ? [line, i] : [i, line]))
    .filter(([x, y]) => blockAt(field, x, y));

// где остановится блок, если пустить его по столбцу; −1: столбец полон
function landingIndex(field: ArenaField, { dir }: Plot, cells: Point[]) {
  let at = -1;
  for (const [i, [x, y]] of cells.entries()) {
    if (!isFree(field, x, y)) break;
    at = i;
    if (dir === 'down' && field.ledges.has(cellIndex(field, x, y))) break;
  }
  return at;
}

// Сложить столько блоков этого цвета на самых низких столбцах, не шире maxLanes. Возвращает, куда легли
export function pileUp(field: ArenaField, plot: Plot, look: string, blocks: number, maxLanes: number) {
  const wide = Math.min(plot.lanes.length, maxLanes, Math.ceil(Math.sqrt(blocks)) + 1),
    depthOf = (lane: number) => landingIndex(field, plot, laneCells(field, plot, lane));
  const windows = count(plot.lanes.length - wide + 1).map(at => {
    const lanes = plot.lanes.slice(at, at + wide);
    return { lanes, depth: Math.min(...lanes.map(depthOf)) };
  });
  const { lanes } = windows.reduce((best, window) => (window.depth > best.depth ? window : best)),
    piled: Point[] = [];
  for (let i = 0; i < blocks; i++) {
    const lane = [...lanes].sort((a, b) => depthOf(b) - depthOf(a))[0],
      cell = laneCells(field, plot, lane)[depthOf(lane)];
    if (!cell) break;
    putBlock(field, cell, look);
    piled.push(cell);
  }
  return piled;
}

// Блоки вместе с тем, что под ними: сколько пустот и далеко ли до опоры
export interface PerchedBlock extends PlacedBlock {
  holes: number;
  isOverHole: boolean; // прямо под ним пусто
  height: number;
}

export const perchedBlocks = (field: ArenaField, plots: Plot[]): PerchedBlock[] =>
  lanesOf(field, plots).flatMap(cells =>
    cells.flatMap(([x, y], i) => {
      const block = blockAt(field, x, y);
      if (!block) return [];
      const below = cells.slice(i + 1).map(([bx, by]) => isFree(field, bx, by));
      return [
        {
          ...block,
          x,
          y,
          holes: below.filter(Boolean).length,
          isOverHole: below[0] ?? false,
          height: cells.length - i,
        },
      ];
    }),
  );
