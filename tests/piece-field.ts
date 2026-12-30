// Поле из уложенных фигур для тестов приёмов.
import { type ArenaField, createField, putBlock } from '../src/domain/arena/field';

// каждая буква это своя фигура, '#' мусор
export function pieceField(rows: string[]): ArenaField {
  const field = createField(rows[0].length, rows.length);
  rows.forEach((row, y) =>
    [...row].forEach((sign, x) => {
      if (sign !== '.') putBlock(field, [x, y], sign, sign === '#' ? -1 : sign.charCodeAt(0));
    }),
  );
  return field;
}
export const letters = (field: ArenaField) =>
  field.blocks.map(row => row.map(block => block?.look ?? '.').join(''));
