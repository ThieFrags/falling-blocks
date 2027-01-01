import { beforeEach, describe, expect, it } from 'vitest';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import { blockAt, createField, fillField } from '../src/domain/arena/field';
import { launch } from '../src/domain/arena/flight';
import { pickaxeTarget, swingPickaxe } from '../src/domain/arena/mechanics/pickaxe';
import { choosePin, letGo, placeOf } from '../src/domain/arena/mechanics/pinned-block';
import { clearLines } from '../src/domain/arena/lines';
import { drawnField } from './arena-helpers';

const drawn = (rows: string[]) => {
  const field = createField(rows[0].length, rows.length);
  fillField(field, rows, { '#': 'red' });
  return field;
};

describe('залипший блок', () => {
  beforeEach(() => setRandomSource(seededRandom(3)));

  it('выбирается только из безопасных, а если таких нет, не выбирается', () => {
    const field = drawn(['....', '#.#.', '####']),
      safe = blockAt(field, 2, 1)!;
    expect(choosePin(field, block => block === safe)).toEqual({ block: safe, isStuck: false });
    expect(choosePin(field, () => false)).toBeNull();
  });

  it('отметка едет вместе с полем, а с убранным рядом пропадает', () => {
    const field = drawn(['....', '..#.', '####']),
      above = blockAt(field, 2, 1)!,
      inside = blockAt(field, 0, 2)!;
    clearLines(field, [2]);
    expect([placeOf(field, above), placeOf(field, inside)]).toEqual([[2, 2], null]);
  });

  it('отпущенный летит до опоры в любую сторону', () => {
    const field = drawn(['#...', '....', '....', '#..#']);
    expect(letGo(field, [0, 3], 'up')).toMatchObject({ x: 0, y: 1, fromX: 0, fromY: 3 });
    letGo(field, [3, 3], 'left');
    expect(drawnField(field)).toEqual(['#...', '#...', '....', '#...']);
  });
});

describe('кирка', () => {
  it('бьёт ближайший блок на пути фигуры, из равных тот, что под серединой', () => {
    const field = drawn(['....', '....', '....', '....', '.#..', '###.', '####']),
      flyer = launch(field, PIECE.T, 'red', 0, 'down');
    expect(pickaxeTarget(field, flyer)).toEqual([1, 4]);
    swingPickaxe(field, flyer);
    expect(pickaxeTarget(field, flyer)).toEqual([1, 5]);
  });

  it('под фигурой пусто: бить нечего', () => {
    const field = drawn(['....', '....', '....', '....', '...#']);
    expect(swingPickaxe(field, launch(field, PIECE.T, 'red', 0, 'down'))).toEqual([]);
  });
});
