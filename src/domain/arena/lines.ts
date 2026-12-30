/** полные ряды и столбцы, в том числе через тело босса */
import type { Point } from '../types';
import { type ArenaField, type PlacedBlock, isBody, takeBlocks } from './field';
import { type Direction, isSideways, vectorOf } from './direction';

export type Axis = 'row' | 'column';

const lineCells = (field: ArenaField, axis: Axis, line: number): Point[] =>
  axis === 'row'
    ? Array.from({ length: field.width }, (_, x) => [x, line])
    : Array.from({ length: field.height }, (_, y) => [line, y]);

// Полный ряд: заняты все клетки, куда можно поставить блок. Клетки босса не считаются,
// но ряд целиком из босса собранным не бывает
export function fullLines(field: ArenaField, axis: Axis = 'row') {
  const count = axis === 'row' ? field.height : field.width;
  return Array.from({ length: count }, (_, line) => line).filter(line => {
    const open = lineCells(field, axis, line).filter(([x, y]) => !isBody(field, x, y));
    return open.length > 0 && open.every(([x, y]) => field.blocks[y][x]);
  });
}

// убрать линии и придвинуть остальное к опоре по направлению dir; возвращает убранное
export function clearLines(
  field: ArenaField,
  lines: number[],
  dir: Direction = 'down',
  axis: Axis = isSideways(dir) ? 'column' : 'row',
): PlacedBlock[] {
  const cells = lines.flatMap(line => lineCells(field, axis, line));
  const taken = takeBlocks(field, cells);
  closeGaps(field, cells, dir);
  return taken;
}

// Каждая убранная клетка сдвигает к себе всё, что было за ней против падения.
// Тело босса держит то, что на нём стоит: через него блоки не проваливаются
export function closeGaps(field: ArenaField, gone: Point[], dir: Direction) {
  const [dx, dy] = vectorOf(dir);
  // сначала дальние от опоры: иначе сдвиг увёл бы ещё не закрытые клетки
  const order = [...gone].sort((a, b) => a[0] * dx + a[1] * dy - (b[0] * dx + b[1] * dy));
  for (const [goneX, goneY] of order) {
    if (isBody(field, goneX, goneY)) continue;
    let [x, y] = [goneX, goneY];
    while (field.blocks[y - dy]?.[x - dx] !== undefined && !isBody(field, x - dx, y - dy)) {
      field.blocks[y][x] = field.blocks[y - dy][x - dx];
      x -= dx;
      y -= dy;
    }
    field.blocks[y][x] = null;
  }
}
