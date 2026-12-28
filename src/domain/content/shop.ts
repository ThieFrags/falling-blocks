/** лавка: цены и товары */
import type { Good } from '../types';

// Лавка рогалика: цены в ресурсах любого вида на первом этаже, дальше умножаются на номер этажа
export const SHOP_PRICES = { card: 8, relic: 18, heart: 25, heartStep: 10, burn: 6, fish: 4 };
const shopGoods = {
  heart: { name: 'Сердце', icon: 'heart', text: 'Плюс одна жизнь. Следующее будет дороже' },
  burn: { name: 'Огниво', icon: 'flame', text: 'Сжигает 4 нижних ряда' },
  fish: { name: 'Связка рыбы', icon: 'fish', text: 'Две рыбы для кота' },
} satisfies Record<string, Good>;
export const SHOP_GOODS: Record<keyof typeof shopGoods, Good> = shopGoods;
export const SHOP_CHANCE = 0.3, // что за второй дверью окажется лавка
  SHOP_PITY = 2; // после стольких этажей без лавки она будет точно
