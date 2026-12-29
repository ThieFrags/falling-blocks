/** кот: рыба, прогулки и проказы. Рогалик и «Подъём» */
// Рыба: сколько в начале забега и за сколько рядов даётся следующая.
export const CAT_FISH = { start: 1, everyRows: 5 };

// прогулка: шаг на соседний столбец, на стенку выше maxClimbCells не лезет, потом сидит; время случайное от и до
export const CAT_WALK = {
  stepMs: 520,
  maxClimbCells: 4,
  firstWalkMs: 1500,
  minMoodMs: 1800,
  maxMoodMs: 4200,
};

// проказы: как часто скидывает блок и сколько потом сидит
export const CAT_MISCHIEF = { firstMs: 16000, minPauseMs: 15000, maxPauseMs: 24000, sitMs: 1800 };

// Обед: сколько блоков съедает за рыбу, сколько ест и сидит после.
// Выбирает самый мешающий: по очку за каждую пустоту ниже и добавки за то, что пусто прямо под блоком,
// что это мусор над пустотой, и за каждый ряд высоты
export const CAT_MEAL = {
  blocks: 1,
  eatMs: 1600,
  sitMs: 1500,
  emptyBelowScore: 3,
  junkScore: 2,
  heightScore: 0.05,
};
