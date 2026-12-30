/** прогноз: что останется на поле после нескольких укладок подряд; само поле не меняется */
import type { Direction } from '../direction';
import { type ArenaField, isInside } from '../field';
import { type Flyer, flyerCells, place } from '../flight';
import { clearLines, fullLines } from '../lines';

export interface ForecastTurn {
  // где ляжет фигура; field: каким поле станет к этому моменту, ряды прошлых ходов уже убраны
  land: (field: ArenaField) => Flyer;
  breaksOutside?: boolean; // если не помещается целиком, не ложится совсем
}

export interface ForecastResult {
  flyer: Flyer;
  isCramped: boolean;
  rows: number[]; // какие ряды соберёт, в координатах поля до их очистки; следующие волны сюда не входят
}

export interface Forecast {
  field: ArenaField;
  turns: ForecastResult[];
}

export const copyField = (field: ArenaField): ArenaField => ({
  ...field,
  blocks: field.blocks.map(row => [...row]),
});

function clearFull(field: ArenaField, dir: Direction = 'down') {
  const rows = fullLines(field);
  for (let lines = rows; lines.length; lines = fullLines(field)) clearLines(field, lines, dir, 'row');
  return rows;
}

export function forecast(field: ArenaField, turns: ForecastTurn[]): Forecast {
  const later = copyField(field);
  clearFull(later); // собранное раньше ещё горит, но к укладке его уже не будет
  const results = turns.map(({ land, breaksOutside = false }): ForecastResult => {
    const flyer = land(later),
      isCramped = flyerCells(flyer).some(([x, y]) => !isInside(later, x, y));
    if (isCramped && breaksOutside) return { flyer, isCramped, rows: [] };
    place(later, flyer);
    return { flyer, isCramped, rows: clearFull(later, flyer.dir) };
  });
  return { field: later, turns: results };
}
