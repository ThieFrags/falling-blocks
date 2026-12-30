import { describe, expect, it } from 'vitest';
import { DIRECTIONS } from '../src/domain/arena/direction';
import { blockAt, createField, fillField, setBody, copyField } from '../src/domain/arena/field';
import { hasEntryRoom } from '../src/domain/arena/mechanics/entry-room';
import { flipDistance, flipStructure } from '../src/domain/arena/mechanics/gravity-flip';
import { drawnField } from './arena-helpers';

const LOOKS = { '#': 'junk' };
const drawn = (rows: string[]) => {
  const field = createField(rows[0].length, rows.length);
  fillField(field, rows, LOOKS);
  return field;
};

describe('переворот гравитации', () => {
  it('постройка улетает целиком в любую сторону и сохраняет просветы', () => {
    const rows = ['......', '......', '..#...', '......', '..##..', '......'];
    const results = Object.fromEntries(
      DIRECTIONS.map(dir => {
        const field = drawn(rows);
        flipStructure(field, dir);
        return [dir, drawnField(field)];
      }),
    );
    expect(results).toEqual({
      down: ['......', '......', '......', '..#...', '......', '..##..'],
      left: ['......', '......', '#.....', '......', '##....', '......'],
      up: ['..#...', '......', '..##..', '......', '......', '......'],
      right: ['......', '......', '....#.', '......', '....##', '......'],
    });
  });

  it('туда и обратно: поле то же самое', () => {
    const rows = ['....', '....', '.#..', '.##.', '#.##'];
    const field = drawn(rows);
    flipStructure(field, 'up');
    flipStructure(field, 'down');
    expect(drawnField(field)).toEqual(rows);
  });

  it('закреплённый блок стоит, остальные летят до первого столкновения с ним', () => {
    const field = drawn(['.....', '.#...', '.....', '.....', '.#..#']);
    const held = blockAt(field, 1, 1)!;
    const flip = flipStructure(field, 'up', [held]);
    expect(drawnField(field)).toEqual(['.....', '.#...', '.#..#', '.....', '.....']);
    expect([flip.distance, flip.touching]).toEqual([2, [[1, 2]]]);
    expect(flip.moves.map(m => [m.fromY, m.y])).toEqual([
      [4, 2],
      [4, 2],
    ]);
  });

  it('тело босса останавливает постройку, пустое поле не ломается', () => {
    const field = drawn(['...', '...', '...', '#.#']);
    setBody(field, [[2, 1]]);
    expect(flipDistance(field, 'up')).toBe(1);
    expect(flipDistance(createField(3, 3), 'up')).toBe(0);
  });
});

describe('место на входе', () => {
  it('блок у края мешает, только если он на пути фигур', () => {
    const side = drawn([...Array(19).fill('..........'), '#........#']),
      middle = drawn([...Array(19).fill('..........'), '....#.....']);
    expect([hasEntryRoom(side, 'up', 2), hasEntryRoom(middle, 'up', 2)]).toEqual([true, false]);
    expect(hasEntryRoom(middle, 'down', 2)).toBe(true);
  });

  it('примерка не трогает настоящее поле', () => {
    const field = drawn(['..', '##']),
      copy = copyField(field);
    flipStructure(copy, 'up');
    expect(drawnField(field)).toEqual(['..', '##']);
  });
});
