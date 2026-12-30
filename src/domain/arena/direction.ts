/** четыре направления полёта и повороты точек */
import type { Matrix, Point } from '../types';

// По часовой стрелке. Номер направления: на сколько четвертей повернуть обычное поле с падением вниз
export const DIRECTIONS = ['down', 'left', 'up', 'right'] as const;
export type Direction = (typeof DIRECTIONS)[number];

const QUARTERS = DIRECTIONS.length;

export const quarterOf = (dir: Direction) => DIRECTIONS.indexOf(dir);
export const turnDirection = (dir: Direction, quarters: number): Direction =>
  DIRECTIONS[(((quarterOf(dir) + quarters) % QUARTERS) + QUARTERS) % QUARTERS];
export const opposite = (dir: Direction) => turnDirection(dir, 2);
export const isSideways = (dir: Direction) => dir === 'left' || dir === 'right';

const VECTORS: Record<Direction, Point> = { down: [0, 1], left: [-1, 0], up: [0, -1], right: [1, 0] };
export const vectorOf = (dir: Direction) => VECTORS[dir];

// из поля с падением вниз в поле с падением dir
export function turnVector([x, y]: Point, dir: Direction): Point {
  let v: Point = [x, y];
  for (let i = 0; i < quarterOf(dir); i++) v = [-v[1], v[0]];
  return v;
}

export const turnMatrix = (m: Matrix): Matrix => m[0].map((_, x) => m.map(row => row[x]).reverse());

// Точка поля height рядов высотой после поворота всего поля на четверть по часовой
export const turnPoint = ([x, y]: Point, height: number): Point => [height - 1 - y, x];
