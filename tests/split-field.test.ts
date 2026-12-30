// Механики двух половин: свои ряды, ожидание в центре, выталкивание, невнимание, здоровье по частям.
import { describe, expect, it } from 'vitest';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { cellIndex, createField, fillField, isBody, setBody } from '../src/domain/arena/field';
import { fits, flyerCells } from '../src/domain/arena/flight';
import { aimed, landingAt, launchAtCenter } from '../src/domain/arena/mechanics/center-launch';
import { countMove, mostNeglected } from '../src/domain/arena/mechanics/neglect';
import { edgeHole, lowestColumns, pushStack, shedRows } from '../src/domain/arena/mechanics/push-stack';
import { clearLines, fullLines } from '../src/domain/arena/lines';
import { SIDES, halfOf, sideOfRow } from '../src/domain/arena/mechanics/split-field';
import { drawnField } from './arena-helpers';

const LOOKS = { '#': 'junk' };
const drawn = (rows: string[]) => {
  const field = createField(rows[0].length, rows.length);
  fillField(field, rows, LOOKS);
  return field;
};
const rowsOf = (cells: number[][]) => [...new Set(cells.map(([, y]) => y))].sort((a, b) => a - b);

describe('две половины', () => {
  it('ряды каждой закрываются к своему краю, соседняя половина не двигается', () => {
    const field = drawn(['####', '#...', '.#..', '..#.', '...#', '####']);
    for (const side of SIDES) {
      const half = halfOf(field, side);
      clearLines(half, fullLines(half), side);
    }
    expect(drawnField(field)).toEqual(['#...', '.#..', '....', '....', '..#.', '...#']);
  });

  it('тело босса видно и из половины', () => {
    const field = createField(4, 6);
    setBody(field, [
      [1, 1],
      [2, 4],
    ]);
    expect(isBody(halfOf(field, 'up'), 1, 1)).toBe(true);
    expect(isBody(halfOf(field, 'down'), 2, 1)).toBe(true);
    expect(halfOf(field, 'down').body).toEqual(new Set([cellIndex(field, 2, 1)]));
  });
});

describe('ожидание в центре', () => {
  it('каждая фигура встаёт у середины и видит оба места посадки', () => {
    const field = createField(10, 22);
    for (let t = 0; t < 7; t++) {
      const flyer = launchAtCenter(field, { t, look: 'red', id: 0, dir: 'down' }, 'down');
      expect(fits(field, flyer)).toBe(true);
      expect(rowsOf(flyerCells(flyer)).every(y => y === 10 || y === 11)).toBe(true);
      expect(rowsOf(flyerCells(landingAt(field, flyer, 'up')))[0]).toBe(0);
      expect(rowsOf(flyerCells(landingAt(field, flyer, 'down'))).at(-1)).toBe(21);
    }
  });

  it('отправленная вверх фигура выглядит так же, как в ожидании', () => {
    const field = createField(10, 22);
    const flyer = launchAtCenter(field, { t: PIECE.J, look: 'red', id: 0, dir: 'down' }, 'down');
    expect(flyerCells(aimed(flyer, 'up'))).toEqual(flyerCells(flyer));
    expect(aimed(aimed(flyer, 'up'), 'down')).toEqual(flyer);
  });
});

describe('выталкивание', () => {
  it('постройка отходит от своего края, вместо неё встаёт ряд с дыркой', () => {
    const top = drawn(['##..', '#...', '....']);
    expect(pushStack(top, 'up', 'junk', 2)).toHaveLength(6);
    expect(drawnField(top)).toEqual(['##.#', '##..', '#...']);
    const bottom = drawn(['....', '...#', '..##']);
    pushStack(bottom, 'down', 'junk', 0);
    expect(drawnField(bottom)).toEqual(['...#', '..##', '.###']);
  });

  it('дырку у края видно, только если она одна', () => {
    const field = drawn(['#.##', '....', '..##']);
    expect([edgeHole(field, 'up'), edgeHole(field, 'down')]).toEqual([1, null]);
  });

  it('новая дырка встаёт под самым низким столбцом', () => {
    expect(lowestColumns(drawn(['....', '#..#', '##.#']), 'down')).toEqual([2]);
    expect(lowestColumns(drawn(['##.#', '....']), 'up')).toEqual([2]);
    expect(lowestColumns(drawn(['...', '...']), 'up')).toEqual([0, 1, 2]);
  });

  it('ряды у края уходят, остальное садится', () => {
    const field = drawn(['#...', '.#..', '..#.', '...#']);
    expect(shedRows(field, 'down', 2)).toHaveLength(2);
    expect(drawnField(field)).toEqual(['....', '....', '#...', '.#..']);
  });

  it('когда сдвигать некуда, поле остаётся прежним', () => {
    const field = drawn(['####', '#...']);
    expect(pushStack(field, 'up', 'junk', 0)).toBeNull();
    expect(drawnField(field)).toEqual(['####', '#...']);
  });

  it('в половине поля толчок не задевает соседнюю', () => {
    const field = drawn(['##..', '....', '#..#', '####']);
    pushStack(halfOf(field, 'up'), 'up', 'junk', 1);
    expect(drawnField(field)).toEqual(['#.##', '##..', '#..#', '####']);
    expect(sideOfRow(field, 1)).toBe('up');
  });
});

it('счёт невнимания: кормленый начинает заново, остальные ждут дальше', () => {
  const neglect = { a: 2, b: 0, c: 1 };
  countMove(neglect, ['a']);
  expect(neglect).toEqual({ a: 0, b: 1, c: 2 });
  expect(mostNeglected(neglect, ['a', 'b', 'c'])).toBe('c');
  expect(mostNeglected({ a: 1, b: 1 }, ['b', 'a'])).toBe('b');
});
