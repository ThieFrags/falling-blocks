/** UPGRADER: ценность ставки и цели, шанс */
import type { Stake, UpgradeTarget } from '../types';
import { keys } from '../common/utils';
import { UPGRADER, UPGRADER_PORTION, UPGRADER_VALUES } from '../config/modes/rogue-upgrader';
import { UPGRADES } from '../content/cards';
import { run, upgrader } from '../state/state';
import { isUseful, relicLimit } from './perks';

export const isSame = (a: Stake, b: Stake) => a.kind === b.kind && a.id === b.id;
const isStaked = (item: Stake) => !!upgrader.open?.stakes.some(s => isSame(s, item));

// сколько ресурсов в одной порции
export const portionSize = () => UPGRADER_PORTION * run.floor;

// Что лежит у игрока. «Запасного сердца» здесь нет: жизнь уже выдана. Потраченное «Второе дыхание» тоже ни к чему
export const stakeable = (): Stake[] => [
  ...keys(run.cards)
    .filter(id => id !== 'heart')
    .map((id): Stake => ({ kind: 'card', id })),
  ...run.relics.filter(id => id !== 'breath' || !run.breathUsed).map((id): Stake => ({ kind: 'relic', id })),
  ...run.souvenirs.map((id): Stake => ({ kind: 'souvenir', id })),
];

// без «Бездонного мешка» остальные редкие должны помещаться
export function isSackNeeded(stakes: Stake[]) {
  const left = run.relics.filter(id => !stakes.some(s => s.kind === 'relic' && s.id === id));
  return !left.includes('sack') && run.relics.includes('sack') && left.length > relicLimit(false);
}

export const canStake = (item: Stake) =>
  isStaked(item) || !isSackNeeded([...(upgrader.open?.stakes ?? []), item]);

const VALUES: Record<Stake['kind'], (item: Stake) => number> = {
  card: item => (item.kind === 'card' ? (run.cards[item.id] ?? 0) * UPGRADER_VALUES.cardLevel : 0),
  relic: () => UPGRADER_VALUES.relic,
  souvenir: () => UPGRADER_VALUES.souvenir,
};
export const stakeValue = () =>
  upgrader.open
    ? upgrader.open.stakes.reduce((sum, item) => sum + VALUES[item.kind](item), 0) +
      upgrader.open.portions * UPGRADER_VALUES.portion
    : 0;

// Обычная цель выдаётся сразу до последнего уровня. Поставил её же: уровни считаются с нуля
export const targetValue = (target: UpgradeTarget) =>
  target.kind === 'relic'
    ? UPGRADER_VALUES.relic
    : (UPGRADES[target.id].max - (isStaked(target) ? 0 : (run.cards[target.id] ?? 0))) *
      UPGRADER_VALUES.cardLevel;

// динамит уже в ставке: «Дешёвый порох» без него ни к чему
export const isTargetUseful = (target: UpgradeTarget) =>
  isUseful(
    target.id,
    run.souvenirs.filter(id => !isStaked({ kind: 'souvenir', id })),
  );

export function upgradeChance() {
  const { open } = upgrader;
  if (!open?.target || !isTargetUseful(open.target)) return 0;
  return Math.min(UPGRADER.maxChance, (UPGRADER.maxChance * stakeValue()) / targetValue(open.target));
}
