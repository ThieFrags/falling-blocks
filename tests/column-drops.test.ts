import { describe, expect, it } from 'vitest';
import { EATER_LEFTOVERS } from '../src/domain/config/modes/legend-eater';
import { SHAPES } from '../src/domain/config/shared/piece-shapes';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import type { Point } from '../src/domain/types';
import { createField, fillField, setBody } from '../src/domain/arena/field';
import { biteBlocks } from '../src/domain/arena/mechanics/bite-blocks';
import { landDrops, placeDrops, scatterDrops } from '../src/domain/arena/mechanics/column-drops';
import { digest, ripenMeals } from '../src/domain/arena/mechanics/digestion';
import { drawnField } from './arena-helpers';

const LOOKS = { '#': 'junk' };
const DOT: Point[] = [[0, 0]];

describe('падение в столбцы', () => {
  it('ложится на блоки, на босса и друг на друга', () => {
    const field = createField(5, 6);
    fillField(field, ['#....', '#....'], LOOKS);
    setBody(field, [[2, 3]]);
    const drops = [0, 2, 4, 4].map(x => ({ shape: DOT, look: 'junk', x }));
    placeDrops(field, landDrops(field, drops, 0));
    expect(drawnField(field)).toEqual(['.....', '.....', '..#..', '#.B..', '#...#', '#...#']);
  });

  it('у входа ничего не оставляет', () => {
    const field = createField(4, 5);
    fillField(field, ['#...', '#...', '#...'], LOOKS);
    expect(landDrops(field, [{ shape: DOT, look: 'junk', x: 0 }], 2)).toEqual([]);
  });

  it('части не достаются одному столбцу, пока места хватает', () => {
    const field = createField(10, 5);
    for (let seed = 1; seed < 10; seed++) {
      setRandomSource(seededRandom(seed));
      const drops = scatterDrops(
        field,
        Array.from({ length: 10 }, () => ({ shape: DOT, look: 'junk' })),
      );
      expect(new Set(drops.map(d => d.x)).size).toBe(10);
    }
  });
});

it('откусывает ближайшие и не дальше, чем достаёт', () => {
  const field = createField(8, 3);
  fillField(field, ['.#.....#', '..#.....', '.......#'], LOOKS);
  expect(biteBlocks(field, [4, 1], { cells: 2, reach: 3.5 }).map(b => [b.x, b.y])).toEqual([
    [2, 1],
    [1, 0],
  ]);
  expect(biteBlocks(field, [4, 1], { cells: 2, reach: 2 })).toEqual([]);
});

describe('переваривание', () => {
  it('в каждой съеденной фигуре остаётся четыре блока', () => {
    expect(EATER_LEFTOVERS).toHaveLength(SHAPES.length);
    for (const parts of EATER_LEFTOVERS) expect(parts.flat()).toHaveLength(4);
  });

  it('возвращается ровно через столько ходов', () => {
    const meal = digest(createField(10, 5), { t: 1, look: 'red' }, EATER_LEFTOVERS, 2);
    expect(meal.drops).toHaveLength(4);
    const first = ripenMeals([meal]);
    expect([first.due.length, first.rest.length]).toEqual([0, 1]);
    expect(ripenMeals(first.rest).due).toEqual([meal]);
  });
});
