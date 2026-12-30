/** серая полоса: полный ряд, который сам не собирается, а трескается, когда собран соседний */
import type { AnyBattle } from '../battle';
import { emit } from '../battle';
import type { Direction } from '../direction';
import { type ArenaField, NO_PIECE, type PlacedBlock } from '../field';
import { fullLines } from '../lines';
import { CLEAR_MS, clearRows } from './clear-rows';

export type StripEvent =
  | { kind: 'rowsLit'; rows: number[]; strips: number[] } // вот-вот исчезнут: собранные и треснувшие
  | { kind: 'stripsBroken'; blocks: PlacedBlock[] };

// полосу узнаём по виду: все блоки полного ряда нарисованы одинаково. Так она переживает любые сдвиги поля
const isStrip = (field: ArenaField, line: number, look: string) =>
  field.blocks[line].every(block => !block || block.look === look);

export const stripLines = (field: ArenaField, look: string) =>
  fullLines(field).filter(line => isStrip(field, line, look));

// Все полные ряды становятся полосами. Звать там, где ряд дополнил не игрок. Возвращает новые полосы
export function turnToStrips(field: ArenaField, look: string) {
  const fresh = fullLines(field).filter(line => !isStrip(field, line, look));
  for (const line of fresh)
    for (const block of field.blocks[line]) if (block) Object.assign(block, { look, piece: NO_PIECE });
  return fresh;
}

interface StripOptions {
  look: string;
  crackMs: number; // сколько горит ряд, если рядом трескается полоса
  dir?: Direction; // куда сдвигается остальное
  damage?: (lines: number, wave: number) => number; // полосы в lines не входят
  done?: () => void;
}

// Очистка рядов, но полосы сами не считаются. Трещина идёт только на соседний ряд
export const clearRowsWithStrips = (battle: AnyBattle, { look, crackMs, ...options }: StripOptions) =>
  clearRows(battle, {
    ...options,
    find(field) {
      const strips = stripLines(field, look),
        rows = fullLines(field).filter(line => !strips.includes(line));
      return { rows, extra: strips.filter(line => rows.includes(line - 1) || rows.includes(line + 1)) };
    },
    lit({ rows, extra: strips }) {
      emit(battle, { kind: 'rowsLit', rows, strips });
      return strips.length ? crackMs : CLEAR_MS;
    },
    extraGone: blocks => emit(battle, { kind: 'stripsBroken', blocks }),
  });
