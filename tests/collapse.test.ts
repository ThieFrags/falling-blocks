import { describe, expect, it } from 'vitest';
import type { ArenaField } from '../src/domain/arena/field';
import { dropLoose, fragmentsOf, looseFragments } from '../src/domain/arena/mechanics/collapse';
import { foresee } from '../src/domain/arena/mechanics/collapse-forecast';
import { settleWaves } from '../src/domain/arena/mechanics/collapse-waves';
import { addLedges, deckCells, removeLedges } from '../src/domain/arena/mechanics/ledges';
import { drawnField } from './arena-helpers';
import { letters, pieceField } from './piece-field';

describe('обрушение', () => {
  it('фигура падает целиком, соседняя не приклеивается', () => {
    const field = pieceField(['AAB', '..B', '...', 'C..']);
    // A держится углом на пустоте, B свободна: падают обе, но C останавливает только A
    while (dropLoose(field).length);
    expect(letters(field)).toEqual(['...', '...', 'AAB', 'C.B']);
  });

  it('хватает одной клетки на устойчивой постройке', () => {
    expect(looseFragments(pieceField(['AAA', '..B', '..B']))).toEqual([]);
    expect(looseFragments(pieceField(['AAA', '..B', '...']))).toHaveLength(2);
  });

  it('две фигуры, которые держатся только друг за друга, падают вместе', () => {
    const field = pieceField(['AA.', 'BA.', 'BB.', '...']);
    expect(looseFragments(field)).toHaveLength(2);
    dropLoose(field);
    expect(letters(field)).toEqual(['...', 'AA.', 'BA.', 'BB.']);
  });

  it('мусор ни с чем не связан, опора держит и разделяет', () => {
    const field = pieceField(['##', 'A.', 'A.', '..']);
    addLedges(field, [[1, 0]]);
    expect(looseFragments(field)).toEqual([
      [[0, 0]],
      [
        [0, 1],
        [0, 2],
      ],
    ]);
    field.ledges.add(2); // под клеткой 0,1 прямо сквозь A: так бывает только в тесте
    expect(fragmentsOf(field)).toHaveLength(4);
  });
});

describe('волны и предсказание', () => {
  const start = () => {
    // два ряда ждут A, после них B закроет нижний
    const field = pieceField(['AB.', 'AB.', '...', '.CC', '.CC', 'D.D']);
    addLedges(field, deckCells(0, 1, 2));
    return field;
  };

  it('без опоры ряды собираются волнами', () => {
    const field = start();
    removeLedges(field, deckCells(0, 1, 2));
    expect(settleWaves(field)).toEqual({ lines: 3, waves: 2 });
    expect(drawnField(field)).toEqual(['...', '...', '...', '...', '...', '.#.']);
  });

  it('предсказание совпадает с тем, что случилось, и поле не трогает', () => {
    const field = start(),
      before = letters(field);
    const remove = (copy: ArenaField) => removeLedges(copy, deckCells(0, 1, 2));
    const forecast = foresee(field, [remove]);
    expect(letters(field)).toEqual(before);
    expect(field.ledges.size).toBe(2);
    expect([forecast.lines, forecast.waves]).toEqual([3, 2]);
    remove(field);
    settleWaves(field);
    const left = forecast.blocks.filter(b => !b.isCleared);
    expect(left.map(b => [b.x, b.y, b.look])).toEqual([[1, 5, 'B']]);
    expect(letters(field)[5]).toBe('.B.');
    // B сначала встаёт на C, а на пол падает уже второй волной
    expect(left[0].landY).toBeLessThan(5);
    const burnedA = forecast.blocks.filter(b => b.look === 'A');
    expect(burnedA.map(b => [b.fromY, b.y])).toEqual([
      [0, 3],
      [1, 4],
    ]);
  });
});
