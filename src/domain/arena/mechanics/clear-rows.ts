/** собранные ряды: сначала вспышка, потом очистка и урон, и так пока ряды находятся */
import { BOSS_DAMAGE } from '../../config/modes/boss-fight';
import { type AnyBattle, after, emit, hit } from '../battle';
import type { Direction } from '../direction';
import { clearLines, fullLines } from '../lines';

// ряды горят столько, прежде чем исчезнуть
export const CLEAR_MS = 220;

interface ClearRowsOptions {
  dir?: Direction; // куда сдвигается остальное
  damage?: (lines: number, wave: number) => number; // wave: какая по счёту очистка за ход, с единицы
  done?: () => void; // когда собирать больше нечего
}

export const rowDamage = (lines: number) => BOSS_DAMAGE.rows[Math.min(lines, BOSS_DAMAGE.rows.length - 1)];

export function clearRows(
  battle: AnyBattle,
  { dir = 'down', damage = rowDamage, done }: ClearRowsOptions = {},
  wave = 1,
) {
  if (!fullLines(battle.field).length) {
    done?.();
    return;
  }
  after(battle, CLEAR_MS, () => {
    const lines = fullLines(battle.field),
      blocks = clearLines(battle.field, lines, dir, 'row');
    emit(battle, { kind: 'cleared', blocks, lines: lines.length });
    const middle = lines[lines.length >> 1];
    hit(battle, damage(lines.length, wave), 'rows', [battle.field.width / 2, middle]);
    if (battle.status === 'play') clearRows(battle, { dir, damage, done }, wave + 1);
  });
}
