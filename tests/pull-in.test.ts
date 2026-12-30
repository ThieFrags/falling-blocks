/** Притяжение к ядру: рывок, съезд столбиков, снос фигуры */
import { describe, expect, it } from 'vitest';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { blocksWhere, createField, fillField } from '../src/domain/arena/field';
import { launch } from '../src/domain/arena/flight';
import { placeCore } from '../src/domain/arena/mechanics/core-body';
import { driftToAxis, pullIn, slideFace } from '../src/domain/arena/mechanics/pull-in';
import { drawnField } from './arena-helpers';

// ядро 2×2 посреди поля 8×8
const core = { x: 3, y: 3, size: 2 };
function drawn(rows: string[]) {
  const field = createField(8, 8);
  fillField(field, rows, { '#': 'junk' });
  placeCore(field, core);
  return field;
}
const START = [
  '...#....',
  '#...#...',
  '........',
  '#..BB.##',
  '...BB...',
  '......#.',
  '........',
  '.......#',
];

describe('рывок к ядру', () => {
  it('на одну клетку: каждый блок приближается, стоящий вплотную держит соседа', () => {
    const field = drawn(START);
    const moves = pullIn(field, core, 1);
    expect(drawnField(field)).toEqual([
      '........',
      '.#.#....',
      '....#...',
      '.#.BB##.',
      '...BB...',
      '.....#..',
      '.......#',
      '........',
    ]);
    expect(moves).toHaveLength(8);
    for (const { x, y, fromX, fromY } of moves) expect(Math.abs(x - fromX) + Math.abs(y - fromY)).toBe(1);
  });

  it('до упора: дальше никто не едет, блоки не теряются, углы остаются углами', () => {
    const field = drawn(START);
    pullIn(field, core, 20);
    expect(pullIn(field, core, 1)).toEqual([]);
    expect(blocksWhere(field, () => true)).toHaveLength(8);
    expect(drawnField(field)[2]).toBe('..###...');
  });

  it('в клетки летящей фигуры ничего не въезжает', () => {
    const field = drawn([]);
    fillField(field, ['...#....', ...Array(7).fill('........')], { '#': 'junk' });
    expect(pullIn(field, core, 3, [[3, 1]])).toEqual([]);
  });
});

it('столбики съезжают к одной грани на клетку вместе со своими пустотами', () => {
  const rows = [
    '...#....',
    '....#...',
    '........',
    '...BB...',
    '...BB...',
    '...##...',
    '........',
    '........',
  ];
  const field = drawn(rows);
  expect(slideFace(field, core, 'down')).toHaveLength(2);
  expect(drawnField(field)).toEqual(['........', '...#....', '....#...', ...rows.slice(3)]);
});

it('снос ведёт фигуру к середине грани и там отпускает', () => {
  const field = drawn([]);
  const flyer = { ...launch(field, PIECE.O, 'red', 0, 'down'), x: 1 };
  expect([driftToAxis(field, core, flyer), driftToAxis(field, core, flyer)]).toEqual([true, true]);
  expect(flyer.x).toBe(3);
  expect(driftToAxis(field, core, flyer)).toBe(false);
});
