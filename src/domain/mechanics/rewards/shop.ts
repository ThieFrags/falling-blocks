/** лавка */
import type { ChoiceOption, ShelfItem } from '../../types';
import { resources } from '../../common/utils';
import { WORKSHOP_POWER } from '../../config/modes/climb-workshop';
import { SHOP_PRICES, SHOP_STOCK } from '../../config/modes/rogue-shop-prices';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { isLegendary, RELICS } from '../../content/cards';
import { SHOP_GOODS } from '../../content/shop';
import { cat, run } from '../../state/state';
import { workshop } from '../../rules/climb';
import { difficulty } from '../../rules/difficulty';
import { hasCat, perk } from '../../rules/perks';
import { isLegendFloor, priceFloor } from '../../rules/run-floors';
import { achieve, resetAchievements } from '../match/achievements';
import { openChoice } from './choice';
import { burnBottomRows } from '../field/garbage';
import { cardOption, freeRelics, openUpgrades, takeRelic } from './rewards';
import { partnerNote } from './fusions';
import { payAny, stockTotal } from '../tools/stock';

// Лавка: комната без боя, где ресурсы меняются на карточки, реликвию, сердце и мелочи.
// Цена списывается любыми ресурсами. Цены и товары в content/shop.
export function shopPrice(kind: keyof typeof SHOP_PRICES) {
  const base =
    (SHOP_PRICES[kind] + (kind === 'heart' ? run.heartsBought * SHOP_PRICES.heartStep : 0)) * priceFloor();
  const cardDiscount = 1 - UPGRADES_POWER.discount.priceShare * perk('discount'),
    friendDiscount = 1 - WORKSHOP_POWER.friend.priceShare * workshop('friend');
  return Math.max(1, Math.round(base * (difficulty().shop ?? 1) * cardDiscount * friendDiscount));
}

// leave: куда идём из лавки
export function openShop(leave: () => void) {
  run.shopDry = 0;
  resetAchievements('shop');
  const cards = openUpgrades().slice(0, SHOP_STOCK.cards),
    relic = freeRelics()[0];
  run.shelf = [
    ...cards.map((id): ShelfItem => ({ kind: 'card', id, price: shopPrice('card') })),
    ...(relic
      ? [{ kind: 'relic' as const, id: relic, price: shopPrice(isLegendary(relic) ? 'legendary' : 'relic') }]
      : []),
    { kind: 'heart', price: shopPrice('heart') },
    // у легенд поле своё, жечь там нечего
    ...(isLegendFloor() ? [] : [{ kind: 'burn' as const, price: shopPrice('burn') }]),
    ...(hasCat() ? [{ kind: 'fish' as const, price: shopPrice('fish') }] : []),
  ];
  showShelf(leave);
}

function showShelf(leave: () => void) {
  openChoice({
    title: 'Лавка',
    text: `У тебя ${resources(stockTotal())}. Платить можно любыми`,
    options: run.shelf.map(item => shopOption(item, leave)),
    skip: leave,
    skipText: 'К боссу',
  });
}

function shopOption(item: ShelfItem, leave: () => void): ChoiceOption {
  const back = () => showShelf(leave);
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
    const card = cardOption(item.id, back);
    return { ...card, ...buy(card.pick) };
  }
  if (item.kind === 'relic')
    return {
      ...RELICS[item.id],
      note: partnerNote(item.id),
      kind: isLegendary(item.id) ? 'причмочка' : 'редкая причмочка',
      rare: true,
      ...buy(() => takeRelic(item.id, back)),
    };
  return {
    ...SHOP_GOODS[item.kind],
    kind: 'товар',
    ...buy(() => {
      if (item.kind === 'heart') {
        run.lives++;
        run.heartsBought++;
      } else if (item.kind === 'burn') burnBottomRows(SHOP_STOCK.burnRows);
      else cat.fish += SHOP_STOCK.fish;
      back();
    }),
  };
}
