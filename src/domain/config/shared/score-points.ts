/** очки: все режимы */
// Почти всё умножается на уровень скорости. Очки за попадание в ритм лежат в modes/rhythm-timing.
export const SCORE_POINTS = {
  rows: [0, 100, 300, 500, 800], // за 0, 1, 2, 3, 4 ряда сразу
  colorBlastPerCell: 20, // ещё умножается на номер взрыва в цепочке
  rainbowPerCell: 20,
  tSpinPerRow: 400,
  comboPerMove: 50, // умножается на длину комбо
  dynamitePerCell: 10,
  furyPerCell: 10,
  cartPerRow: 60,
  laser: 100,
  deflectedItem: 50, // предмет отбит точно в босса
  // эти от уровня скорости не зависят
  softDropPerCell: 1,
  hardDropPerCell: 2,
  bossPerNumber: 1000, // умножается на номер босса в БОСС РАШ
  roomPerFloor: 500, // комната рогалика, умножается на этаж
};

// с какой по счёту удачной фигуры подряд комбо приносит очки, урон и ярость
export const COMBO_FROM_MOVES = 2;
