/** UPGRADER: ценность ставки и цели, шанс */
import type { RelicId, RiskKey, Stake, UpgradeTarget } from '../types';
import { keys } from '../common/utils';
import { UPGRADER, UPGRADER_PORTION, UPGRADER_RISK, UPGRADER_VALUES } from '../config/modes/rogue-upgrader';
import { isLegendary, UPGRADES } from '../content/cards';
import { run, upgrader } from '../state/state';
import { fusionWith } from './fusions';
import { isUseful, relicLimit } from './perks';
import { priceFloor } from './run-floors';

export const isSame = (a: Stake, b: Stake) => a.kind === b.kind && a.id === b.id;
const isStaked = (item: Stake) => !!upgrader.open?.stakes.some(s => isSame(s, item));

// сколько ресурсов в одной порции
export const portionSize = () => UPGRADER_PORTION * priceFloor();

// Что лежит у игрока. Сплавы не ставим: их пришлось бы разбирать. «Запасного сердца» здесь нет: жизнь уже выдана. Потраченное «Второе дыхание» тоже ни к чему
export const stakeable = (): Stake[] => [
  ...keys(run.cards)
    .filter(id => id !== 'heart')
    .map((id): Stake => ({ kind: 'card', id })),
  ...run.relics
    .filter(id => !fusionWith(id) && (id !== 'breath' || !run.breathUsed))
    .map((id): Stake => ({ kind: 'relic', id })),
  ...run.souvenirs.map((id): Stake => ({ kind: 'souvenir', id })),
];

// без «Бездонного мешка» остальные редкие должны помещаться
export function isSackNeeded(stakes: Stake[]) {
  const left = run.relics.filter(id => !stakes.some(s => s.kind === 'relic' && s.id === id));
  return (
    !left.includes('sack') &&
    run.relics.includes('sack') &&
    left.length - run.fusions.length > relicLimit(false)
  );
}

export const canStake = (item: Stake) =>
  isStaked(item) || !isSackNeeded([...(upgrader.open?.stakes ?? []), item]);

const relicValue = (id: RelicId) => (isLegendary(id) ? UPGRADER_VALUES.legendary : UPGRADER_VALUES.relic);

const VALUES: Record<Stake['kind'], (item: Stake) => number> = {
  card: item => (item.kind === 'card' ? (run.cards[item.id] ?? 0) * UPGRADER_VALUES.cardLevel : 0),
  relic: item => (item.kind === 'relic' ? relicValue(item.id) : 0),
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
    ? relicValue(target.id)
    : (UPGRADES[target.id].max - (isStaked(target) ? 0 : (run.cards[target.id] ?? 0))) *
      UPGRADER_VALUES.cardLevel;

// динамит уже в ставке: «Дешёвый порох» без него ни к чему
export const isTargetUseful = (target: UpgradeTarget) =>
  isUseful(
    target.id,
    run.souvenirs.filter(id => !isStaked({ kind: 'souvenir', id })),
  );

// шанс в выбранном режиме или в том, который игрок только разглядывает
export function upgradeChance(risk: RiskKey = upgrader.open?.risk ?? 'calm') {
  const { open } = upgrader;
  if (!open?.target || !isTargetUseful(open.target)) return 0;
  const calm = Math.min(UPGRADER.maxChance, (UPGRADER.stakeShare * stakeValue()) / targetValue(open.target));
  return calm * UPGRADER_RISK[risk].chanceShare;
}
