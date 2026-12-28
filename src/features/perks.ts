/** что даёт сборка в забеге */
import type { BossKey, Cost, FloorCurse, RelicId, ToolKey, UpgradeId } from '../types';
import { keys } from '../core/utils';
import { run } from '../core/state';
import { CLUSTER_SIZE, TOOLS, COLORS } from '../config/rules';
import { showBonus } from '../ui/messages';
import { deflectSound } from '../audio/boss-tracks';

// Что сейчас даёт сборка игрока. Вне забега все проверки возвращают ноль или false.
export const perk = (id: UpgradeId) => (run.active ? run.cards[id] || 0 : 0);
export const hasRelic = (id: RelicId) => run.active && run.relics.includes(id);
export const hasTrophy = (id: BossKey) => run.active && run.trophies.includes(id);
export const floorCurse = (id: FloorCurse) => run.active && run.curse === id;

export const clusterSize = () => CLUSTER_SIZE - perk('prism');

// какие предметы крафта доступны и сколько стоят с учётом сборки
export const toolKeys = () =>
  keys(TOOLS).filter(k => !TOOLS[k].blueprint || (run.active && (run.blueprints as ToolKey[]).includes(k)));
export function toolCost(k: ToolKey): Cost {
  if (hasRelic('forge') && run.crafted % 3 === 2) return {};
  const cost: Cost = { ...TOOLS[k].cost };
  if (k === 'tnt') cost.Y = (cost.Y ?? 0) - perk('powder');
  return cost;
}

export const colorOf = (t: number) => COLORS[t === 6 && hasRelic('palette') ? 5 : t];

// защита от первой пакости в комнате
export function umbrellaBlocks() {
  if (!hasRelic('umbrella') || run.umbrellaUsed) return false;
  run.umbrellaUsed = true;
  showBonus('Зонт отразил пакость!');
  deflectSound();
  return true;
}
