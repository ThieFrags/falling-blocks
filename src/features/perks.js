/** что даёт сборка в забеге */
import { run } from '../core/state';
import { CLUSTER_SIZE, TOOLS, COLORS } from '../config/rules';
import { showBonus } from '../ui/messages';
import { deflectSound } from '../audio/boss-tracks';

// Что сейчас даёт сборка игрока. Вне забега все проверки возвращают ноль или false.
export const perk = id => (run.active ? run.cards[id] || 0 : 0);
export const hasRelic = id => run.active && run.relics.includes(id);
export const hasTrophy = id => run.active && run.trophies.includes(id);
export const floorCurse = id => run.active && run.curse === id;

export const clusterSize = () => CLUSTER_SIZE - perk('prism');

// какие предметы крафта доступны и сколько стоят с учётом сборки
export const toolKeys = () =>
  Object.keys(TOOLS).filter(k => !TOOLS[k].blueprint || (run.active && run.blueprints.includes(k)));
export function toolCost(k) {
  if (hasRelic('forge') && run.crafted % 3 === 2) return {};
  const cost = { ...TOOLS[k].cost };
  if (k === 'tnt') cost.Y -= perk('powder');
  return cost;
}

export const colorOf = t => COLORS[t === 6 && hasRelic('palette') ? 5 : t];

// защита от первой пакости в комнате
export function umbrellaBlocks() {
  if (!hasRelic('umbrella') || run.umbrellaUsed) return false;
  run.umbrellaUsed = true;
  showBonus('Зонт отразил пакость!');
  deflectSound();
  return true;
}
