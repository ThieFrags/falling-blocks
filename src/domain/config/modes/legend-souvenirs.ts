/** сувениры и причмочки в боях с легендарными боссами: рогалик и «Подъём» */
// Сила самих сувениров: shared/tool-effects, причмочек: modes/rogue-upgrades, урон: modes/boss-fight.
// Сколько ждать анимацию каждого: SOUVENIR_MS.
// furyPower: во сколько раз сильнее удары в ярости; сколько фигур она держится, написано в modes/rogue-fury.
export const LEGEND_PERKS = { furyPower: 2 }; // «удваивает» в обучении поправить вместе с числом

// сколько бой стоит, пока видно, что сделал сувенир
export const SOUVENIR_MS = {
  blast: 420,
  flood: 420,
  pick: 260,
  cart: 420,
  magnet: 420,
  cat: 320,
  rewind: 320,
};
