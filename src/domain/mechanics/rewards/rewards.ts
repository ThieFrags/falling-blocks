/** карточки и редкие причмочки на выбор */
import type { ChoiceOption, RelicId, RewardKind, UpgradeId } from '../../types';
import { dice, shuffle } from '../../common/random';
import { keys, resources } from '../../common/utils';
import { WORKSHOP_POWER } from '../../config/modes/climb-workshop';
import { RUN_FLOORS } from '../../config/modes/rogue-floors';
import {
  HEAL_ROWS,
  RARE_CARD_CHANCE,
  RELIC_LIMIT,
  REWARD_CHOICE,
  SUPPLIES,
} from '../../config/modes/rogue-rewards';
import { RELICS_POWER } from '../../config/modes/rogue-upgrades';
import { RELICS, UPGRADES } from '../../content/cards';
import { emit } from '../../events/events';
import { run } from '../../state/state';
import { workshop } from '../../rules/climb';
import { hasRelic, isUseful } from '../../rules/perks';
import { isUnlocked } from '../match/achievements';
import { openChoice } from './choice';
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
    kind: c.build,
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
  shuffle(keys(RELICS).filter(id => isUnlocked(id) && isUseful(id) && !run.relics.includes(id)));

export const relicLimit = () =>
  RELIC_LIMIT +
  (hasRelic('sack') ? RELICS_POWER.sack.slots : 0) +
  WORKSHOP_POWER.slot.relicSlots * workshop('slot');

// сколько причмочек на выбор: больше с «Четвёртой картой» и после викторины без ошибок
export const cardsOnChoice = () =>
  REWARD_CHOICE.cards +
  WORKSHOP_POWER.fourth.cards * workshop('fourth') +
  (run.lucky ? REWARD_CHOICE.luckyExtra : 0);

export function offerCards(title: string, next: () => void) {
  const amount = cardsOnChoice();
  run.lucky = false;
  const roll = () => {
    const upgrades = openUpgrades();
    // то, что уже есть, попадается чаще: так складывается сборка
    upgrades.sort((a, b) => (run.cards[b] ? 1 : 0) * dice() - (run.cards[a] ? 1 : 0) * dice());
    return shuffle(upgrades.slice(0, amount).map(id => cardOption(id, next)));
  };
  openChoice({
    title,
    text: 'Этаж ' + run.floor + ' из ' + RUN_FLOORS,
    options: roll(),
    reroll: roll,
    skip: next,
  });
}

export function offerRelics(
  title: string,
  next: () => void,
  text = 'Редкие причмочки меняют правила до конца забега',
) {
  const roll = () =>
    freeRelics()
      .slice(0, REWARD_CHOICE.relics)
      .map(id => ({
        ...RELICS[id],
        kind: RELICS[id].build,
        rare: true,
        pick: () => takeRelic(id, next),
      }));
  const options = roll();
  if (!options.length) {
    offerCards('Выбери причмочку', next);
    return;
  }
  openChoice({ title, text, options, reroll: roll, skip: next });
}

export function takeRelic(id: RelicId, next: () => void) {
  if (run.relics.length < relicLimit() + (id === 'sack' ? RELICS_POWER.sack.slots : 0)) {
    run.relics.push(id);
    next();
    return;
  }
  // мест нет: одну придётся оставить
  openChoice({
    title: 'Мест нет. Что выбросить?',
    text: `С собой не больше ${relicLimit()} редких причмочек`,
    options: [...run.relics, id].map(old => ({
      ...RELICS[old],
      kind: old === id ? 'новая' : RELICS[old].build,
      pick() {
        run.relics = [...run.relics, id].filter(r => r !== old);
        next();
      },
    })),
  });
}
