/** комнаты между боссами: цели, осада, викторина, сундук. Рогалик и «Подъём» */
// Цели комнат. Собрать рядов: first + этаж.
export const ROWS_ROOM = { first: 5 },
  LIVING_ROOM = { first: 3 };

// «Разминка»: сколько особых ходов, ещё один через каждые floorsPerExtra этажа;
// взрыв динамита или вагонетки идёт в счёт от blastCells клеток
export const COMBO_ROOM = { first: 3, floorsPerExtra: 4, blastCells: 4 };

// «Раскопки»: сколько рядов мусора поднимается; freeRows рядов сверху остаются свободными
export const DIG_ROOM = { first: 4, perFloor: 0.7, freeRows: 6 };

// «Осада»: сколько продержаться и как часто поднимается ряд.
// Пауза короче на каждом этаже и за каждый лишний мусорный ряд сложности (run.garbage)
export const SURVIVE_ROOM = {
  durationMs: 50000,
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
