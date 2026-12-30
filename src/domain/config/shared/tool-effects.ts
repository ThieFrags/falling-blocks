/** сила предметов крафта и сувениров во всех режимах, где они доступны */
// Очки за них лежат в shared/score-points, урон боссу в modes/boss-fight, ярость в modes/rogue-fury.
// взрыв в обе стороны от центра: 1 это квадрат 3×3
export const DYNAMITE_REACH_CELLS = 1;

// кирка: сколько клеток захватывает в каждую сторону от центра
export const PICKAXE_REACH_CELLS = 1;

// ведро: сколько пустот заливает за раз
export const BUCKET_HOLES = 5;

// вагонетка: сколько нижних рядов сносит
export const CART_ROWS = 2;

// магнит: меньше блоков не стягивает, куча не шире стольких столбцов
export const MAGNET = { minBlocks: 2, maxPileColumns: 4 };

// часы: на сколько ходов назад хватает памяти
export const REWIND_MOVES = 3;
