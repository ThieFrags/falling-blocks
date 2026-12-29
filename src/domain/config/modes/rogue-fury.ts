/** ярость игрока: сколько копится и длится. Рогалик и «Подъём» */
// full: полная шкала; relicDurationMs: с редкой причмочкой «Кровь кипит»;
// gain: общий множитель всего, что перечислено в FURY_GAIN; reachCells: взрыв вокруг каждой клетки фигуры
export const FURY = { full: 100, durationMs: 2500, relicDurationMs: 4000, gain: 0.5, reachCells: 1 };

export const FURY_GAIN = {
  perRow: 9,
  perBlastCell: 1.6,
  perDynamiteCell: 2,
  cart: 12,
  tSpin: 15,
  perComboMove: 3, // умножается на длину комбо
  bossDefeated: 30,
};
