/** серая полоса: полный ряд, который сам не собирается, а трескается, когда собран соседний */
import type { AnyBattle } from '../battle';
import { after, emit, hit } from '../battle';
import type { Direction } from '../direction';
import { type ArenaField, NO_PIECE, type PlacedBlock } from '../field';
import { clearLines, fullLines } from '../lines';
import { CLEAR_MS, rowDamage } from './clear-rows';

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

// Очистка рядов, как clearRows, но полосы сами не считаются. Трещина идёт только на соседний ряд
export function clearRowsWithStrips(battle: AnyBattle, options: StripOptions, wave = 1) {
  const { look, crackMs, dir = 'down', damage = rowDamage, done } = options;
  const find = () => {
    const strips = stripLines(battle.field, look),
      rows = fullLines(battle.field).filter(line => !strips.includes(line));
    return { rows, strips: strips.filter(line => rows.includes(line - 1) || rows.includes(line + 1)) };
  };
  const lit = find();
  if (!lit.rows.length) {
    done?.();
    return;
  }
  emit(battle, { kind: 'rowsLit', ...lit });
  after(battle, lit.strips.length ? crackMs : CLEAR_MS, () => {
    const { rows, strips } = find(),
      gone = clearLines(battle.field, [...rows, ...strips], dir, 'row'),
      broken = gone.filter(({ y }) => strips.includes(y));
    if (broken.length) emit(battle, { kind: 'stripsBroken', blocks: broken });
    emit(battle, { kind: 'cleared', blocks: gone.filter(b => !broken.includes(b)), lines: rows.length });
    const middle = rows[rows.length >> 1] ?? 0;
    hit(battle, damage(rows.length, wave), 'rows', [battle.field.width / 2, middle]);
    if (battle.status === 'play') clearRowsWithStrips(battle, options, wave + 1);
  });
}
