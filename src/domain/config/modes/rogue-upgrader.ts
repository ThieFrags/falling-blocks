/** UPGRADER: машина, где вещи ставят на лучшую. Рогалик и «Подъём» */
// Шанс = stakeShare × ценность ставки / ценность цели, но не больше maxChance.
// В среднем машина забирает почти треть того, что в неё кладут
export const UPGRADER = {
  stakeShare: 0.7,
  maxChance: 0.75,
  tries: 1, // запусков за визит
  shelf: { cards: 3, relics: 3 }, // сколько целей на полке
};

// Рычаг риска: во сколько раз меньше шанс и сколько крутится стрелка.
// Что выпадает вместе с целью, написано в content/risks. Ставка при неудаче сгорает всегда
export const UPGRADER_RISK = {
  calm: { chanceShare: 1, spinMs: 4200 },
  bold: { chanceShare: 0.7, spinMs: 5000 },
  allIn: { chanceShare: 0.4, spinMs: 6000 },
};

// Ценность. Обычная причмочка: столько за каждый уровень, остальные за вещь целиком
export const UPGRADER_VALUES = { cardLevel: 1, relic: 4, legendary: 6, souvenir: 4, portion: 0.5 };

// порция ресурсов, умножается на этаж: две порции стоят как обычная причмочка в лавке
export const UPGRADER_PORTION = 2;

// дверь с машиной: с какого этажа, шанс и этаж, к которому её предложат точно
export const UPGRADER_DOOR = { fromFloor: 2, chance: 0.2, sureByFloor: 5 };
