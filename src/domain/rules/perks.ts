/** что даёт сборка в забеге */
import type { BossKey, Cost, FloorCurse, RelicId, SouvenirId, ToolKey, UpgradeId } from '../types';
import { keys } from '../common/utils';
import { COLOR_BLAST } from '../config/shared/color-blasts';
import { COLORS, PIECE } from '../config/shared/piece-shapes';
import { DYNAMITE_REACH_CELLS } from '../config/shared/tool-effects';
import { TOOLS } from '../config/shared/tool-prices';
import { WORKSHOP_POWER } from '../config/modes/climb-workshop';
import { RELIC_LIMIT } from '../config/modes/rogue-rewards';
import { RELICS_POWER, UPGRADES_POWER } from '../config/modes/rogue-upgrades';
import { run, tools } from '../state/state';
import { workshop } from './climb';
import { isBossRush, isPure, usesResources } from './mode';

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
export function toolKeys() {
  if (isBossRush()) return keys(TOOLS);
  if (!usesResources()) return [];
  return keys(TOOLS).filter(k => (run.active ? run.souvenirs.includes(k) : !TOOLS[k].runOnly));
}

export const chargeCount = (id: SouvenirId) => tools.charges[id] ?? 0;

export const hasCat = () =>
  isBossRush() ? tools.charges.cat !== undefined : run.active && run.souvenirs.includes('cat');

// причмочки, от которых без сувенира нет толку: пока его нет, их не предлагаем
const NEEDS: Partial<Record<UpgradeId | RelicId, (souvenirs: readonly SouvenirId[]) => boolean>> = {
  powder: has => has.includes('tnt'),
  shrapnel: has => has.includes('tnt'),
  fishing: has => has.includes('cat'),
  gourmet: has => has.includes('cat'),
  forge: has => has.some(id => id !== 'cat'),
};
export const isUseful = (id: UpgradeId | RelicId, souvenirs: readonly SouvenirId[] = run.souvenirs) =>
  NEEDS[id]?.(souvenirs) ?? true;

// сколько редких причмочек можно носить; withSack: с тем, что даёт «Бездонный мешок»
export const relicLimit = (withSack = hasRelic('sack')) =>
  RELIC_LIMIT + (withSack ? RELICS_POWER.sack.slots : 0) + WORKSHOP_POWER.slot.relicSlots * workshop('slot');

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
