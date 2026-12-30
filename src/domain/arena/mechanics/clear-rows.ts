/** собранные ряды: сначала вспышка, потом очистка и урон, и так пока ряды находятся */
import { BOSS_DAMAGE } from '../../config/modes/boss-fight';
import { type AnyBattle, after, emit, hit } from '../battle';
import type { Direction } from '../direction';
import type { ArenaField, PlacedBlock } from '../field';
import { clearLines, fullLines } from '../lines';

// ряды горят столько, прежде чем исчезнуть
export const CLEAR_MS = 220;

// rows: собраны игроком, extra: исчезают вместе с ними, но рядами не считаются
export interface RowsToClear {
  rows: number[];
  extra: number[];
}

interface ClearRowsOptions {
  dir?: Direction; // куда сдвигается остальное
  damage?: (lines: number, wave: number) => number; // wave: какая по счёту очистка за ход, с единицы
  find?: (field: ArenaField) => RowsToClear; // если не всякий полный ряд собран игроком
  lit?: (found: RowsToClear) => number; // ряды загорелись; сколько им гореть
  extraGone?: (blocks: PlacedBlock[]) => void; // исчезло то, что было в extra
  done?: () => void; // когда собирать больше нечего
}

export const rowDamage = (lines: number) => BOSS_DAMAGE.rows[Math.min(lines, BOSS_DAMAGE.rows.length - 1)];

const allFull = (field: ArenaField): RowsToClear => ({ rows: fullLines(field), extra: [] });

export function clearRows(battle: AnyBattle, options: ClearRowsOptions = {}, wave = 1) {
  const { dir = 'down', damage = rowDamage, find = allFull, lit, extraGone, done } = options;
  const found = find(battle.field);
  if (!found.rows.length) {
    done?.();
    return;
  }
  after(battle, lit?.(found) ?? CLEAR_MS, () => {
    const { rows, extra } = find(battle.field),
      gone = clearLines(battle.field, [...rows, ...extra], dir, 'row'),
      aside = gone.filter(({ y }) => extra.includes(y));
    if (aside.length) extraGone?.(aside);
    emit(battle, { kind: 'cleared', blocks: gone.filter(b => !aside.includes(b)), lines: rows.length });
    const middle = rows[rows.length >> 1];
    hit(battle, damage(rows.length, wave), 'rows', [battle.field.width / 2, middle]);
    if (battle.status === 'play') clearRows(battle, options, wave + 1);
  });
}
