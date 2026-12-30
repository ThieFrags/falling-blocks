import { expect, it } from 'vitest';
import { setBody } from '../src/domain/arena/field';
import { addLedges } from '../src/domain/arena/mechanics/ledges';
import {
  canShiftSection,
  meaningfulSections,
  sectionCuts,
  shiftEffect,
  shiftSection,
} from '../src/domain/arena/mechanics/section-shift';
import { letters, pieceField } from './piece-field';

it('крайний столбец полосы переходит на другой край, остальные ряды на месте', () => {
  const field = pieceField(['A..B', 'A..B', 'CD.E', 'F...']);
  shiftSection(field, { top: 1, rows: 2, dx: 1 });
  expect(letters(field)).toEqual(['A..B', 'BA..', 'ECD.', 'F...']);
  shiftSection(field, { top: 1, rows: 2, dx: -1 });
  expect(letters(field)).toEqual(['A..B', 'A..B', 'CD.E', 'F...']);
});

it('разрез виден только там, где фигура правда распадётся', () => {
  const field = pieceField(['A.SS', 'ASS.', 'A...']);
  // палка разойдётся, а у S верх останется стоять на своём же низе
  expect(sectionCuts(field, { top: 1, rows: 2, dx: 1 })).toEqual([[0, 0]]);
});

it('опора внутри полосы или тело босса не дают её двигать, опора по границе не мешает', () => {
  const field = pieceField(['...', '...', '...', '...']);
  const section = { top: 1, rows: 2, dx: 1 };
  addLedges(field, [
    [0, 0],
    [0, 2],
  ]);
  expect(canShiftSection(field, section)).toBe(true);
  addLedges(field, [[1, 1]]);
  expect(canShiftSection(field, section)).toBe(false);
  field.ledges.clear();
  setBody(field, [[2, 2]]);
  expect(canShiftSection(field, section)).toBe(false);
  expect(canShiftSection(field, { top: 3, rows: 2, dx: 1 })).toBe(false);
});

it('из сдвигов остаются те, что меняют дыры, но не хоронят поле', () => {
  const field = pieceField(['.A...', '.A...', 'BD.CC', 'BD.CC']);
  const right = { top: 2, rows: 2, dx: 1 },
    left = { ...right, dx: -1 };
  // влево дыра встаёт под палку, вправо палка просто окажется на соседе
  expect(shiftEffect(field, left)).toEqual({ buried: 0, fell: 2, lines: 2 });
  expect(meaningfulSections(field, [left, right], 0)).toEqual([left]);
  // поле целиком в полосе: переносить его вбок скучно, но если выбора нет, берём и такое
  const flat = pieceField(['.....', 'AB.CC']);
  const dull = { top: 0, rows: 2, dx: 1 };
  expect(shiftEffect(flat, dull)).toEqual({ buried: 0, fell: 0, lines: 0 });
  expect(meaningfulSections(flat, [dull], 0)).toEqual([dull]);
});
