/** что даёт сборка в забеге */
import type { BossKey, Cost, FloorCurse, RelicId, ToolKey, UpgradeId } from '../types';
import { keys } from '../common/utils';
import { COLOR_BLAST } from '../config/shared/color-blasts';
import { COLORS, PIECE } from '../config/shared/piece-shapes';
import { DYNAMITE_REACH_CELLS } from '../config/shared/tool-effects';
import { TOOLS } from '../config/shared/tool-prices';
import { RELICS_POWER, UPGRADES_POWER } from '../config/modes/rogue-upgrades';
import { run } from '../state/state';
import { isPure } from './mode';

// Что сейчас даёт сборка игрока. Вне забега все проверки возвращают ноль или false.
export const perk = (id: UpgradeId) => (run.active ? run.cards[id] || 0 : 0);

// сила причмочки по списку уровней, без неё ноль
export const perkPower = (id: UpgradeId, levels: readonly number[]) => levels[perk(id) - 1] ?? 0;

export const hasRelic = (id: RelicId) => run.active && run.relics.includes(id);

export const hasTrophy = (id: BossKey) => run.active && run.trophies.includes(id);

export const floorCurse = (id: FloorCurse) => run.active && run.curse === id;

// сколько клеток одного цвета взрываются; в чистом режиме никакой группы не хватит
export const clusterSize = () =>
  isPure() ? Infinity : COLOR_BLAST.minCells - UPGRADES_POWER.prism.fewerCells * perk('prism');

// какие предметы крафта доступны и сколько стоят с учётом сборки
export const toolKeys = () =>
  keys(TOOLS).filter(k => !isPure() && (run.active ? run.souvenirs.includes(k) : !TOOLS[k].runOnly));

export const hasCat = () => run.active && run.souvenirs.includes('cat');

// причмочки, от которых без сувенира нет толку: пока его нет, их не предлагаем
const NEEDS: Partial<Record<UpgradeId | RelicId, () => boolean>> = {
  powder: () => run.souvenirs.includes('tnt'),
  shrapnel: () => run.souvenirs.includes('tnt'),
  fishing: hasCat,
  gourmet: hasCat,
  forge: () => toolKeys().length > 0,
};
export const isUseful = (id: UpgradeId | RelicId) => NEEDS[id]?.() ?? true;

export function toolCost(k: ToolKey): Cost {
  const { every } = RELICS_POWER.forge;
  if (hasRelic('forge') && run.crafted % every === every - 1) return {};
  const cost: Cost = { ...TOOLS[k].cost };
  if (k === 'tnt') cost.Y = (cost.Y ?? 0) - UPGRADES_POWER.powder.cheaperByGunpowder * perk('powder');
  return cost;
}

export const colorOf = (t: number) => COLORS[t === PIECE.L && hasRelic('palette') ? PIECE.J : t];

// взрыв динамита в обе стороны от центра, в клетках
export const dynamiteReach = () =>
  hasRelic('shrapnel') ? RELICS_POWER.shrapnel.reachCells : DYNAMITE_REACH_CELLS;
