/** прогноз: что останется на поле после нескольких укладок подряд; само поле не меняется */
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

export function forecast(field: ArenaField, turns: ForecastTurn[]): Forecast {
  const later = copyField(field);
  const results = turns.map(({ land, breaksOutside = false }): ForecastResult => {
    const flyer = land(later),
      isCramped = flyerCells(flyer).some(([x, y]) => !isInside(later, x, y));
    if (isCramped && breaksOutside) return { flyer, isCramped, rows: [] };
    place(later, flyer);
    const rows = fullLines(later);
    for (let lines = rows; lines.length; lines = fullLines(later)) clearLines(later, lines, flyer.dir, 'row');
    return { flyer, isCramped, rows };
  });
  return { field: later, turns: results };
}
