/** лавка: цены, товары и как часто она попадается. Рогалик и «Подъём» */
// Цены в ресурсах любого вида на первом этаже, дальше умножаются на номер этажа.
// heartStep: на столько дороже каждое следующее сердце
export const SHOP_PRICES = { card: 4, relic: 9, legendary: 14, heart: 13, heartStep: 5, burn: 3, fish: 2 };

// сколько обычных причмочек на полке, сколько рядов сжигает огниво, сколько рыб в связке («две» в описании)
export const SHOP_STOCK = { cards: 2, burnRows: 4, fish: 2 };

// шанс лавки за второй дверью; после maxFloorsWithout этажей без неё она будет точно
export const SHOP_DOOR = { chance: 0.3, maxFloorsWithout: 2 };
