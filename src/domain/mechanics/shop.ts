/** лавка */
import type { ChoiceOption, ShelfItem } from '../types';
import { resources } from '../common/utils';
import { RELICS } from '../content/cards';
import { SHOP_GOODS, SHOP_PRICES } from '../content/shop';
import { cat, run } from '../state/state';
import { workshop } from '../rules/climb';
import { difficulty } from '../rules/difficulty';
import { perk } from '../rules/perks';
import { achieve, resetAchievements } from './achievements';
import { openChoice } from './choice';
import { burnBottomRows } from './garbage';
import { cardOption, freeRelics, openUpgrades, takeRelic } from './rewards';
import { startRunBoss } from './run-boss';
import { payAny, stockTotal } from './stock';

// Лавка: комната без боя, где ресурсы меняются на карточки, реликвию, сердце и мелочи.
// Цена списывается любыми ресурсами. Цены и товары в content/shop.
export function shopPrice(kind: keyof typeof SHOP_PRICES) {
  const base =
    (SHOP_PRICES[kind] + (kind === 'heart' ? run.heartsBought * SHOP_PRICES.heartStep : 0)) * run.floor;
  return Math.max(
    1,
    Math.round(
      base * (difficulty().shop ?? 1) * (1 - 0.2 * perk('discount')) * (1 - 0.15 * workshop('friend')),
    ),
  );
}

export function openShop() {
  run.shopDry = 0;
  resetAchievements('shop');
  const cards = openUpgrades().slice(0, 2),
    relic = freeRelics()[0];
  run.shelf = [
    ...cards.map((id): ShelfItem => ({ kind: 'card', id, price: shopPrice('card') })),
    ...(relic ? [{ kind: 'relic' as const, id: relic, price: shopPrice('relic') }] : []),
    { kind: 'heart', price: shopPrice('heart') },
    { kind: 'burn', price: shopPrice('burn') },
    { kind: 'fish', price: shopPrice('fish') },
  ];
  showShelf();
}

export function showShelf() {
  openChoice({
    title: 'Лавка',
    text: `У тебя ${resources(stockTotal())}. Платить можно любыми`,
    options: run.shelf.map(shopOption),
    skip: startRunBoss,
    skipText: 'К боссу',
  });
}

export function shopOption(item: ShelfItem): ChoiceOption {
  const buy = (act: () => void) => ({
    price: item.price,
    pick() {
      payAny(item.price);
      achieve('shopper');
      run.shelf = run.shelf.filter(o => o !== item);
      act();
    },
  });
  if (item.kind === 'card') {
    const card = cardOption(item.id, showShelf);
    return { ...card, ...buy(card.pick) };
  }
  if (item.kind === 'relic')
    return {
      ...RELICS[item.id],
      kind: 'редкая причмочка',
      rare: true,
      ...buy(() => takeRelic(item.id, showShelf)),
    };
  return {
    ...SHOP_GOODS[item.kind],
    kind: 'товар',
    ...buy(() => {
      if (item.kind === 'heart') {
        run.lives++;
        run.heartsBought++;
      } else if (item.kind === 'burn') burnBottomRows(4);
      else cat.fish += 2;
      showShelf();
    }),
  };
}
