/** что даёт сборка в забеге */
import type { BossKey, Cost, FloorCurse, RelicId, ToolKey, UpgradeId } from '../types';
import { keys } from '../common/utils';
import { COLOR_BLAST } from '../config/shared/color-blasts';
import { COLORS, PIECE } from '../config/shared/piece-shapes';
import { DYNAMITE_REACH_CELLS } from '../config/shared/tool-effects';
import { TOOLS } from '../config/shared/tool-prices';
import { RELICS_POWER, UPGRADES_POWER } from '../config/modes/rogue-upgrades';
import { run } from '../state/state';

// Что сейчас даёт сборка игрока. Вне забега все проверки возвращают ноль или false.
export const perk = (id: UpgradeId) => (run.active ? run.cards[id] || 0 : 0);

export const hasRelic = (id: RelicId) => run.active && run.relics.includes(id);

export const hasTrophy = (id: BossKey) => run.active && run.trophies.includes(id);

export const floorCurse = (id: FloorCurse) => run.active && run.curse === id;

export const clusterSize = () => COLOR_BLAST.minCells - UPGRADES_POWER.prism.fewerCells * perk('prism');

// какие предметы крафта доступны и сколько стоят с учётом сборки
export const toolKeys = () =>
  keys(TOOLS).filter(k => !TOOLS[k].blueprint || (run.active && (run.blueprints as ToolKey[]).includes(k)));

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
