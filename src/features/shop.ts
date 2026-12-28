/** лавка */
import type { ChoiceOption, Resource, ShelfItem } from '../types';
import { tools, run, cat } from '../core/state';
import { renderInventory } from '../ui/hotbar';
import { SHOP_PRICES, SHOP_GOODS } from '../data/shop';
import { difficulty } from './difficulty';
import { perk } from './perks';
import { workshop } from './climb';
import { resetAchievements, achieve } from './achievements';
import { openUpgrades, freeRelics, startRunBoss, cardOption, takeRelic, burnBottomRows } from './run';
import { openChoice } from '../ui/choice-screen';
import { resources, keys } from '../core/utils';
import { RELICS } from '../data/cards';

// Лавка: комната без боя, где ресурсы меняются на карточки, реликвию, сердце и мелочи.
// Цена списывается любыми ресурсами. Цены и товары в data/shop.
export const stockTotal = () => Object.values(tools.stock).reduce((a, b) => a + b, 0);

export function payAny(n: number) {
  // берём то, чего больше всего
  for (let i = 0; i < n; i++) {
    const k = keys(tools.stock).sort((a, b) => tools.stock[b] - tools.stock[a])[0];
    tools.stock[k]--;
  }
  renderInventory();
}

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
