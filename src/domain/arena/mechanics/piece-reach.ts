/** куда фигуру вообще можно довести: все места, где она встанет, если двигать и крутить её как угодно */
import type { Point } from '../../types';
import type { ArenaField } from '../field';
import { type Flyer, advance, canAdvance, fits, flyerCells, rotate, rotateHalf, shift } from '../flight';

const MOVES: ((field: ArenaField, flyer: Flyer) => boolean)[] = [
  advance,
  (field, flyer) => shift(field, flyer, -1),
  (field, flyer) => shift(field, flyer, 1),
  (field, flyer) => rotate(field, flyer, 1),
  (field, flyer) => rotate(field, flyer, -1),
  rotateHalf,
];

export function restingPlaces(field: ArenaField, start: Flyer): Flyer[] {
  if (!fits(field, start)) return [];
  const seen = new Set<string>(),
    places = [start];
  // список растёт, пока мы по нему идём
  for (const place of places)
    for (const move of MOVES) {
      const next = { ...place };
      if (!move(field, next)) continue;
      const key = `${next.x},${next.y},${next.turns}`;
      if (seen.has(key)) continue;
      seen.add(key);
      places.push(next);
    }
  return places.filter(place => !canAdvance(field, place));
}

export const touches = (cells: Point[], targets: Point[]) =>
  cells.some(([x, y]) => targets.some(([tx, ty]) => tx === x && ty === y));

export const canReach = (places: Flyer[], targets: Point[]) =>
  places.some(place => touches(flyerCells(place), targets));
