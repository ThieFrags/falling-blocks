/** товары лавки */
import type { Good } from '../types';
import { bottomRows } from '../common/utils';
import { SHOP_STOCK } from '../config/modes/rogue-shop-prices';

// цены и количество: config/modes/rogue-shop-prices
const shopGoods = {
  heart: { name: 'Сердце', icon: 'heart', text: 'Плюс одна жизнь. Следующее будет дороже' },
  burn: { name: 'Огниво', icon: 'flame', text: `Сжигает ${bottomRows(SHOP_STOCK.burnRows)}` },
  fish: { name: 'Связка рыбы', icon: 'fish', text: 'Две рыбы для кота' },
} satisfies Record<string, Good>;
export const SHOP_GOODS: Record<keyof typeof shopGoods, Good> = shopGoods;
