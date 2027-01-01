/** что даёт сборка в забеге */
import type { BossKey, Cost, FloorCurse, RelicId, Resource, SouvenirId, ToolKey, UpgradeId } from '../types';
import { dice, randomInt } from '../common/random';
import { keys } from '../common/utils';
import { COLOR_BLAST, RAINBOW_CHANCE_STEP } from '../config/shared/color-blasts';
import { COLORS, PIECE } from '../config/shared/piece-shapes';
import {
  BUCKET_HOLES,
  CART_ROWS,
  DYNAMITE_REACH_CELLS,
  PICKAXE_REACH_CELLS,
} from '../config/shared/tool-effects';
import { TOOLS } from '../config/shared/tool-prices';
import { WORKSHOP_POWER } from '../config/modes/climb-workshop';
import { RELIC_LIMIT } from '../config/modes/rogue-rewards';
import { RELICS_POWER, UPGRADES_POWER } from '../config/modes/rogue-upgrades';
import { cardOf } from '../content/cards';
import { game, run, tools } from '../state/state';
import { workshop } from './climb';
import { isBossRush, isPure, usesResources } from './mode';

const CELLS_IN_PIECE = 4;

// От причмочки про сувенир без него нет толку: пока его нет, её не предлагаем, а взятая спит
export function isUseful(id: UpgradeId | RelicId, souvenirs: readonly SouvenirId[] = run.souvenirs) {
  if (id === 'forge') return souvenirs.some(s => s !== 'cat');
  const { souvenir } = cardOf(id);
  return !souvenir || souvenirs.includes(souvenir);
}

// Что сейчас даёт сборка игрока. Вне забега все проверки возвращают ноль или false.
export const perk = (id: UpgradeId) => (run.active && isUseful(id) ? run.cards[id] || 0 : 0);

// сила причмочки по списку уровней, без неё ноль
export const perkPower = (id: UpgradeId, levels: readonly number[]) => levels[perk(id) - 1] ?? 0;

export const hasRelic = (id: RelicId) => run.active && run.relics.includes(id) && isUseful(id);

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

// сколько редких причмочек можно носить; withSack: с тем, что даёт «Бездонный мешок»
export const relicLimit = (withSack = hasRelic('sack')) =>
  RELIC_LIMIT + (withSack ? RELICS_POWER.sack.slots : 0) + WORKSHOP_POWER.slot.relicSlots * workshop('slot');

// какая причмочка удешевляет предмет и на каком ресурсе
const DISCOUNTS = {
  tnt: { perk: 'powder', resource: 'Y' },
  pick: { perk: 'handle', resource: 'I' },
  bucket: { perk: 'tap', resource: 'I' },
  cart: { perk: 'grease', resource: 'I' },
  magnet: { perk: 'fridge', resource: 'I' },
  rewind: { perk: 'spring', resource: 'S' },
} as const satisfies Record<ToolKey, { perk: UpgradeId; resource: Resource }>;

// «Петля»: первая отмотка в комнате даром
export const isFreeRewind = (k: ToolKey) => k === 'rewind' && hasRelic('loop') && !run.loopUsed;

// «Золотая кузня»: этот предмет даром
export const isForgeFree = () =>
  hasRelic('forge') && run.crafted % RELICS_POWER.forge.every === RELICS_POWER.forge.every - 1;

export function toolCost(k: ToolKey): Cost {
  if (isFreeRewind(k) || isForgeFree()) return {};
  const { perk: id, resource } = DISCOUNTS[k],
    cost: Cost = { ...TOOLS[k].cost };
  cost[resource] = (cost[resource] ?? 0) - UPGRADES_POWER[id].cheaperBy * perk(id);
  return cost;
}

export const colorOf = (t: number) => COLORS[t === PIECE.L && hasRelic('palette') ? PIECE.J : t];

// сколько прибавляет к удару по боссу сборка забега
export function damageShare({ hp, maxHp }: { hp: number; maxHp: number }) {
  const { dejavu, kick, finish, grudge } = UPGRADES_POWER;
  const isWeak = hp < maxHp * finish.healthShare;
  return (
    (run.isRewound ? perkPower('dejavu', dejavu.damageShare) : 0) +
    (run.hasHit ? 0 : perkPower('kick', kick.damageShare)) +
    (isWeak ? perkPower('finish', finish.damageShare) : 0) +
    Math.min(grudge.maxShare, Math.max(0, run.quietPieces) * perkPower('grudge', grudge.sharePerPiece))
  );
}

// во сколько раз дольше падает фигура с причмочками
export const fallShare = () =>
  (1 + UPGRADES_POWER.feather.fallPauseShare * perk('feather')) *
  (run.calmLeft > 0 ? UPGRADES_POWER.breather.fallPause : 1);

// Какая клетка новой фигуры радужная, −1: никакая. Звать один раз на фигуру: шанс растёт с каждой без неё
export function rollRainbow() {
  const chance = RAINBOW_CHANCE_STEP * (1 + perkPower('star', UPGRADES_POWER.star.chanceShare));
  if (++game.rainbowDry * chance <= dice()) return -1;
  game.rainbowDry = 0;
  return randomInt(0, CELLS_IN_PIECE - 1);
}

// взрыв динамита в обе стороны от центра, в клетках
export const dynamiteReach = () =>
  hasRelic('shrapnel') ? RELICS_POWER.shrapnel.reachCells : DYNAMITE_REACH_CELLS;

// кирка: клетки в каждую сторону от центра
export const pickaxeReach = () =>
  hasRelic('drill') ? RELICS_POWER.drill.reachCells : { x: PICKAXE_REACH_CELLS, y: PICKAXE_REACH_CELLS };

export const bucketHoles = () => BUCKET_HOLES + UPGRADES_POWER.bottom.moreHoles * perk('bottom');

export const cartRows = () => CART_ROWS + (hasRelic('train') ? RELICS_POWER.train.moreRows : 0);

// сколько самых частых цветов стягивает магнит
export const magnetColors = () => (hasRelic('poles') ? RELICS_POWER.poles.colors : 1);

// сколько раз одну фигуру можно обменять через Hold
export const holdsPerPiece = () => 1 + (hasRelic('secondHand') ? RELICS_POWER.secondHand.moreHolds : 0);
