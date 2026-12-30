/** Стороны входа: порядок, заряд поворота, спасение */
import { describe, expect, it } from 'vitest';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import { type Course, circleEntry, randomEntry } from '../src/domain/arena/mechanics/entry-order';
import { addMarks } from '../src/domain/arena/mechanics/turn-charge';

const course = (): Course => ({ step: 1, last: 'right', repeats: 0, made: 0 });

describe('порядок сторон', () => {
  it('по кругу, а каждые три фигуры разворот', () => {
    const state = course();
    const made = Array.from({ length: 7 }, () => circleEntry(state, 3));
    expect(made.map(({ dir }) => dir)).toEqual(['down', 'left', 'up', 'left', 'down', 'right', 'down']);
    expect(made.map(({ isReversed }) => isReversed)).toEqual([false, false, false, true, false, false, true]);
  });

  it('случайно, но не чаще двух подряд', () => {
    setRandomSource(seededRandom(7));
    const state = course();
    const dirs = Array.from({ length: 300 }, () => randomEntry(state, 2));
    expect(dirs.some((dir, i) => dir === dirs[i + 1] && dir === dirs[i + 2])).toBe(false);
    expect(dirs.some((dir, i) => dir === dirs[i + 1])).toBe(true);
  });
});

it('метки складываются в заряд, лишние при полном запасе пропадают', () => {
  const state = { marks: 0, charge: 0 },
    price = { marks: 3, max: 1 };
  expect(addMarks(state, 2, price)).toBe(false);
  expect(addMarks(state, 2, price)).toBe(true);
  expect(state).toEqual({ marks: 0, charge: 1 });
  expect(addMarks(state, 5, price)).toBe(false);
  expect(state).toEqual({ marks: 0, charge: 1 });
});
