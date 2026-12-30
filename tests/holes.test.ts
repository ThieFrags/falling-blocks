import { describe, expect, it } from 'vitest';
import { createField, fillField } from '../src/domain/arena/field';
import { type HoleKind, fillHoles, findHoles } from '../src/domain/arena/mechanics/holes';
import type { Direction } from '../src/domain/arena/direction';
import { drawnField } from './arena-helpers';

const filled = (rows: string[], dir: Direction, kind?: HoleKind) => {
  const field = createField(rows[0].length, rows.length);
  fillField(field, rows, { '#': 'red' });
  fillHoles(field, findHoles(field, dir, kind), 'junk');
  return drawnField(field);
};
// справа пещера с боковым входом, слева закрытая полость
const CAVES = ['......', '.##..#', '#..#..', '######'];

describe('дырки', () => {
  it('открытый колодец остаётся пустым, клетка под блоком забивается', () => {
    expect(filled(['.....', '.#.#.', '...#.', '.#.#.'], 'down')).toEqual([
      '.....',
      '.#.#.',
      '.#.#.',
      '.#.#.',
    ]);
  });

  it('только закрытая полость: пещера с боковым входом не считается', () => {
    expect(filled(CAVES, 'down')).toEqual(['......', '.##..#', '####.#', '######']);
    expect(filled(CAVES, 'down', 'enclosed')).toEqual(['......', '.##..#', '####..', '######']);
  });

  it('направление любое: при полёте вверх дырка над блоком', () => {
    expect(filled(['...', '#..', '...', '.#.'], 'up')).toEqual(['##.', '##.', '.#.', '.#.']);
    expect(filled(['..#.', '....'], 'left')).toEqual(['###.', '....']);
    expect(filled(['..#.', '....'], 'right')).toEqual(['..##', '....']);
  });
});
