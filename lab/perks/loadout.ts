/** Каталог и смена причмочек. Сборка одна и та же на странице и в забеге. */
import type { FusionId, RelicId, SouvenirId, UpgradeId } from '../../src/domain/types';
import { keys } from '../../src/domain/common/utils';
import { RELICS_POWER } from '../../src/domain/config/modes/rogue-upgrades';
import { ACHIEVEMENTS } from '../../src/domain/content/achievements';
import { cardOf, RELICS, SOUVENIRS, UPGRADES } from '../../src/domain/content/cards';
import { game, run } from '../../src/domain/state/state';
import { fusionWith, takenSlots } from '../../src/domain/rules/fusions';
import { relicLimit } from '../../src/domain/rules/perks';
import { fuse } from '../../src/domain/mechanics/rewards/fusions';
import { cardOption, takeRelic } from '../../src/domain/mechanics/rewards/rewards';
import { takeSouvenir } from '../../src/domain/mechanics/rewards/souvenirs';

export type PerkId = UpgradeId | RelicId;
export const PERKS = [...keys(UPGRADES), ...keys(RELICS)];
export const BUILDS = [...new Set(PERKS.map(id => cardOf(id).build).filter(name => !!name))];
export const isUpgrade = (id: PerkId): id is UpgradeId => Object.hasOwn(UPGRADES, id);
export const unlock = (id: PerkId) => Object.values(ACHIEVEMENTS).find(a => a.opens === id);
export const levelOf = (id: PerkId) =>
  isUpgrade(id) ? (run.cards[id] ?? 0) : Number(run.relics.includes(id));
export const equipped = () => [...keys(run.cards), ...run.relics];
export const buildKey = () => JSON.stringify([run.cards, run.relics, run.fusions, run.souvenirs]);

// В открытом выборе уже посчитаны цены и уровни. При замене сборки они бы устарели.
export const editingBlocked = () => game.state === 'choice' || game.state === 'quiz';

export function blockedReason(id: PerkId) {
  if (editingBlocked()) return 'Закончи выбор или вернись в каталог';
  if (isUpgrade(id)) return null;
  if (fusionWith(id)) return 'Сначала разбери сплав';
  if (id === 'sack') {
    if (levelOf(id) && takenSlots() - 1 > relicLimit() - RELICS_POWER.sack.slots)
      return 'Сначала убери лишние редкие причмочки';
  } else if (!levelOf(id) && takenSlots() >= relicLimit()) return 'Все редкие места заняты';
  return null;
}

// В игре взятие награды ведёт в следующую комнату. На стенде остаёмся на месте.
const stay = () => {};

function setUpgrade(id: UpgradeId, level: number) {
  if (!Number.isInteger(level) || level < 0 || level > UPGRADES[id].max) return;
  const old = levelOf(id);
  if (level > old) {
    for (let n = old; n < level; n++) cardOption(id, stay).pick();
    return;
  }
  if (level) run.cards[id] = level;
  else delete run.cards[id];
  // Снятие уже потраченного сердца не должно закончить пробу.
  if (id === 'heart') run.lives = Math.max(1, run.lives - (old - level));
}

export function setPerk(id: PerkId, level: number) {
  if (blockedReason(id)) return;
  if (isUpgrade(id)) setUpgrade(id, level);
  else if (!level) run.relics = run.relics.filter(key => key !== id);
  else if (level === 1 && !levelOf(id)) takeRelic(id, stay);
}

// В забеге сплав дают за босса и обратно не разбирают, на стенде можно и так и так
export function toggleFusion(id: FusionId) {
  if (editingBlocked()) return;
  if (run.fusions.includes(id)) run.fusions = run.fusions.filter(key => key !== id);
  else fuse(id);
}

// Сувениры на стенде свои: сначала собраны все, лишние можно снять. В забеге выпал бы один случайный.
export const SOUVENIR_IDS = keys(SOUVENIRS);

export function toggleSouvenir(id: SouvenirId) {
  if (editingBlocked()) return;
  if (run.souvenirs.includes(id)) run.souvenirs = run.souvenirs.filter(key => key !== id);
  else takeSouvenir(id);
}

export function clearBuild() {
  if (editingBlocked()) return;
  run.relics = [];
  run.fusions = [];
  for (const id of keys(run.cards)) setUpgrade(id, 0);
}
