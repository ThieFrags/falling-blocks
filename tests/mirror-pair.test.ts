// Зеркальная пара: форма, общий сдвиг, встречный поворот.
import { describe, expect, it } from 'vitest';
import { COLORS, PIECE } from '../src/domain/config/shared/piece-shapes';
import { type ArenaField, createField, putBlock } from '../src/domain/arena/field';
import { type Flyer, advance, fits, flyerCells } from '../src/domain/arena/flight';
import { type Pair, launchPair, shiftPair, turnPair } from '../src/domain/arena/mechanics/mirror-pair';

const make = (field: ArenaField, t: number) => launchPair(field, { t, look: COLORS[t], id: 0, dir: 'down' });
const text = (cells: number[][]) => cells.map(c => c.join()).sort();
// верхняя, отражённая относительно середины, совпадает с нижней
const isMirrored = (field: ArenaField, { up, down }: Pair) =>
  text(flyerCells(up).map(([x, y]) => [x, field.height - 1 - y])).join() === text(flyerCells(down)).join();
const canFit = (field: ArenaField, flyers: Flyer[]) => flyers.every(flyer => fits(field, flyer));

describe('зеркальная пара', () => {
  it('S отражается в Z, J в L, остальные в себя', () => {
    const field = createField(10, 22);
    const seen = [...COLORS.keys()].map(t => make(field, t).up.t);
    expect(seen).toEqual([PIECE.I, PIECE.O, PIECE.T, PIECE.Z, PIECE.S, PIECE.L, PIECE.J]);
    for (const t of COLORS.keys()) expect(isMirrored(field, make(field, t))).toBe(true);
  });

  it('любые повороты у стен и на ходу сохраняют отражение, и пара не заходит за середину', () => {
    const field = createField(10, 22);
    for (const t of COLORS.keys())
      for (const step of [1, -1] as const) {
        const pair = make(field, t);
        for (const quarter of [1, 1, -1, 2, -1, -1, 1, 2] as const) {
          turnPair(field, pair, quarter);
          while (!shiftPair(field, pair, step).length);
          advance(field, pair.up);
          advance(field, pair.down);
          expect(isMirrored(field, pair)).toBe(true);
          expect(canFit(field, [pair.up, pair.down])).toBe(true);
          expect(flyerCells(pair.up).every(([, y]) => y < 11)).toBe(true);
        }
      }
  });

  it('верхняя крутится по часовой, нижняя против', () => {
    const field = createField(10, 22),
      pair = make(field, PIECE.T);
    turnPair(field, pair, 1);
    // у верхней нос смотрел вниз и ушёл влево; нижняя отражает её
    expect(pair.up.m).toEqual([
      [0, 1, 0],
      [1, 1, 0],
      [0, 1, 0],
    ]);
    expect([pair.up.turns, pair.down.turns]).toEqual([1, 3]);
  });

  it('помеха одной держит обеих и называет виноватую', () => {
    const field = createField(10, 22),
      pair = make(field, PIECE.O),
      before = [pair.up.x, pair.down.x];
    putBlock(field, [6, 9], 'junk');
    expect(shiftPair(field, pair, 1)).toEqual(['up']);
    expect([pair.up.x, pair.down.x]).toEqual(before);
    expect(shiftPair(field, pair, -1)).toEqual([]);
    expect(pair.up.x).toBe(pair.down.x);
  });
});
