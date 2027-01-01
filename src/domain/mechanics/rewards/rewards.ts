/** карточки и редкие причмочки на выбор */
import type { ChoiceOption, RelicId, RewardKind, SouvenirId, UpgradeId } from '../../types';
import { dice, shuffle } from '../../common/random';
import { keys, resources } from '../../common/utils';
import { WORKSHOP_POWER } from '../../config/modes/climb-workshop';
import {
  HEAL_ROWS,
  LEGENDARY_CHANCE,
  RARE_CARD_CHANCE,
  PARTNER_CHANCE,
  REWARD_CHOICE,
  SUPPLIES,
} from '../../config/modes/rogue-rewards';
import { RELICS_POWER } from '../../config/modes/rogue-upgrades';
import { isLegendary, kindOf, RELICS, SOUVENIRS, UPGRADES } from '../../content/cards';
import { emit } from '../../events/events';
import { run } from '../../state/state';
import { workshop } from '../../rules/climb';
import { fusionWith, partnerOf, takenSlots } from '../../rules/fusions';
import { isUseful, relicLimit } from '../../rules/perks';
import { runFloors } from '../../rules/run-floors';
import { isUnlocked } from '../match/achievements';
import { openChoice } from './choice';
import { dropFusion, fusionCard, fusionOptions, partnerNote } from './fusions';
import { burnBottomRows } from '../field/garbage';
import { gainResources } from '../tools/stock';

// награда за дверью
export function giveReward(kind: RewardKind | null, next: () => void) {
  if (kind === 'heal') burnBottomRows(HEAL_ROWS);
  if (kind === 'supplies') {
    gainResources(0, SUPPLIES);
    emit('bonus', 'Припасы: ' + resources(SUPPLIES));
  }
  next();
}

export function cardOption(id: UpgradeId, next: () => void): ChoiceOption {
  const c = UPGRADES[id],
    level = (run.cards[id] || 0) + 1;
  return {
    icon: c.icon,
    name: c.name,
    kind: kindOf(c),
    text: c.text(level),
    level,
    max: c.max,
    rare: !!c.rare,
    pick() {
      run.cards[id] = level;
      if (id === 'heart') run.lives++;
      next();
    },
  };
}

// что ещё можно взять
export const openUpgrades = () =>
  shuffle(
    keys(UPGRADES).filter(
      id =>
        isUnlocked(id) &&
        isUseful(id) &&
        (run.cards[id] || 0) < UPGRADES[id].max &&
        (!UPGRADES[id].rare || dice() < RARE_CARD_CHANCE),
    ),
  );

export const freeRelics = () =>
  shuffle(
    keys(RELICS).filter(
      id =>
        isUnlocked(id) &&
        isUseful(id) &&
        !run.relics.includes(id) &&
        (!isLegendary(id) || dice() < LEGENDARY_CHANCE),
    ),
  );

// сколько причмочек на выбор: больше с «Четвёртой картой»
export const cardsOnChoice = () => REWARD_CHOICE.cards + WORKSHOP_POWER.fourth.cards * workshop('fourth');

export function offerCards(title: string, next: () => void) {
  const amount = cardsOnChoice();
  const roll = () => {
    const upgrades = openUpgrades();
    // то, что уже есть, попадается чаще: так складывается сборка
    upgrades.sort((a, b) => (run.cards[b] ? 1 : 0) * dice() - (run.cards[a] ? 1 : 0) * dice());
    // одна всегда про свой сувенир, остальные общие; общих не хватило, тогда ещё про сувениры
    const own = upgrades.filter(id => UPGRADES[id].souvenir),
      common = upgrades.filter(id => !UPGRADES[id].souvenir),
      cards = [...own.slice(0, 1), ...common, ...own.slice(1)];
    return shuffle(cards.slice(0, amount).map(id => cardOption(id, next)));
  };
  openChoice({
    title,
    text: 'Этаж ' + run.floor + ' из ' + runFloors(),
    options: roll(),
    reroll: roll,
    skip: next,
  });
}

const relicOption = (id: RelicId, next: () => void): ChoiceOption => ({
  ...RELICS[id],
  kind: kindOf(RELICS[id]),
  note: partnerNote(id),
  rare: true,
  pick: () => takeRelic(id, next),
});

// что ещё можно прокачать у этих сувениров
const souvenirUpgrades = (owned: readonly SouvenirId[], next: () => void) => {
  const isOwn = ({ souvenir }: { souvenir?: SouvenirId }) => !!souvenir && owned.includes(souvenir);
  return [
    ...keys(UPGRADES)
      .filter(id => isOwn(UPGRADES[id]) && (run.cards[id] || 0) < UPGRADES[id].max)
      .map(id => cardOption(id, next)),
    ...keys(RELICS)
      .filter(id => isOwn(RELICS[id]) && !run.relics.includes(id))
      .map(id => relicOption(id, next)),
  ];
};

// За легенду: новых сувениров уже не будет, зато один из своих станет сильнее
export function offerAnyUpgrade(next: () => void) {
  const options = shuffle(souvenirUpgrades(run.souvenirs, next)).slice(0, REWARD_CHOICE.souvenirs);
  if (!options.length) {
    next();
    return;
  }
  openChoice({
    title: 'Прокачай сувенир',
    text: 'Подарок за легенду: один уровень даром',
    options,
  });
}

// сувенир с босса приходит сразу с одним уровнем: иначе с последнего его не успеть прокачать
export function offerSouvenirUpgrade(souvenir: SouvenirId, next: () => void) {
  const options = souvenirUpgrades([souvenir], next);
  if (!options.length) {
    next();
    return;
  }
  openChoice({
    title: 'Что прокачать сразу?',
    text: `${SOUVENIRS[souvenir].name} уже с тобой. Один уровень в подарок`,
    options,
  });
}

// Редкие на выбор. Есть одна часть сплава: вторая иногда выходит вперёд
function relicsOnChoice() {
  const free = freeRelics(),
    partner = free.find(partnerOf);
  const list = partner && dice() < PARTNER_CHANCE ? [partner, ...free.filter(id => id !== partner)] : free;
  return list.slice(0, REWARD_CHOICE.relics);
}

// withFusion: рядом с редкими карточка сплава, если обе части уже на руках
export function offerRelics(
  title: string,
  next: () => void,
  text = 'Редкие причмочки меняют правила до конца забега',
  withFusion = false,
) {
  const roll = () => [
    ...relicsOnChoice().map(id => relicOption(id, next)),
    ...(withFusion ? fusionOptions(next) : []),
  ];
  const options = roll();
  if (!options.length) {
    offerCards('Выбери причмочку', next);
    return;
  }
  openChoice({ title, text, options, reroll: roll, skip: next });
}

export function takeRelic(id: RelicId, next: () => void) {
  if (takenSlots() < relicLimit() + (id === 'sack' ? RELICS_POWER.sack.slots : 0)) {
    run.relics.push(id);
    next();
    return;
  }
  // мест нет: одну придётся оставить
  openChoice({
    title: 'Мест нет. Что выбросить?',
    text: `С собой не больше ${relicLimit()} редких причмочек`,
    options: [
      ...[...run.relics.filter(old => !fusionWith(old)), id].map(old => ({
        ...RELICS[old],
        kind: old === id ? 'новая' : kindOf(RELICS[old]),
        note: partnerNote(old),
        pick() {
          run.relics = [...run.relics, id].filter(r => r !== old);
          next();
        },
      })),
      ...run.fusions.map(old => ({
        ...fusionCard(old),
        pick() {
          dropFusion(old);
          run.relics.push(id);
          next();
        },
      })),
    ],
  });
}
