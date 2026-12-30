/** комнаты между боссами: цели, осада, викторина, сундук. Рогалик и «Подъём» */
// Цели комнат, наборы те же, что у RUN_BOSS_HP в rogue-floors.
//   rows      «Чистка», собрать рядов: first + perFloor × этаж
//   digRows   «Раскопки», рядов мусора: так же, и ещё лишние ряды сложности (run.garbage)
//   moves     «Разминка», особых ходов: first и ещё один через каждые floorsPerExtra этажа
//   siegeMs   «Осада», сколько продержаться: first + perFloor × этаж
export const ROOM_GOALS = {
  steep: {
    rows: { first: 6, perFloor: 2 },
    digRows: { first: 5, perFloor: 0.8 },
    moves: { first: 3, floorsPerExtra: 2 },
    siegeMs: { first: 36000, perFloor: 4000 },
  },
  gentle: {
    rows: { first: 5, perFloor: 1 },
    digRows: { first: 4, perFloor: 0.7 },
    moves: { first: 3, floorsPerExtra: 4 },
    siegeMs: { first: 50000, perFloor: 0 },
  },
};

// «Живые блоки», собрать рядов: first + этаж, на всех сложностях одинаково
export const LIVING_ROOM = { first: 3 };

// «Разминка»: взрыв динамита или вагонетки идёт в счёт от blastCells клеток
export const COMBO_ROOM = { blastCells: 4 };

// «Раскопки»: freeRows рядов сверху остаются свободными
export const DIG_ROOM = { freeRows: 6 };

// «Осада»: как часто поднимается ряд.
// Пауза короче на каждом этаже и за каждый лишний мусорный ряд сложности (run.garbage)
export const SURVIVE_ROOM = {
  firstRowMs: 6000,
  rowPauseMs: 8200,
  fasterPerFloorMs: 550,
  fasterPerGarbageMs: 900,
};

// столько клеток, разбитых взрывами, идут за один ряд
export const SMASHED_CELLS_PER_ROW = 10;

// викторина после первой комнаты; «Три вопроса» в её плашке поправить вместе с числом
// noAnswerRageMs: отменил все вопросы, и босс этажа столько в ярости с начала боя
export const TRIVIA = { questions: 3, resourcesPerAnswer: 3, garbagePerMistake: 1, noAnswerRageMs: 30000 };

// шанс сундука за второй дверью, если там не лавка (она в modes/rogue-shop-prices)
export const CHEST_CHANCE = 0.4;

// проклятие «Фигуры падают быстрее»: на какую долю короче пауза падения
export const HASTE_CURSE_SHARE = 0.25;
