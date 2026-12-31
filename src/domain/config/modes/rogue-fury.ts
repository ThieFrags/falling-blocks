/** ярость игрока: сколько копится и длится. Рогалик и «Подъём» */
// full: полная шкала; blasts: сколько фигур взорвётся, durationMs: за сколько их надо уложить, остаток сгорает;
// relicBlasts и relicDurationMs: с редкой причмочкой «Кровь кипит»;
// gain: общий множитель всего, что перечислено в FURY_GAIN; reachCells: взрыв вокруг каждой клетки фигуры
export const FURY = {
  full: 100,
  blasts: 3,
  durationMs: 5000,
  relicBlasts: 4,
  relicDurationMs: 7000,
  gain: 0.5,
  reachCells: 1,
};

export const FURY_GAIN = {
  perRow: 9,
  perBlastCell: 1.6,
  perDynamiteCell: 2,
  cart: 12,
  tSpin: 15,
  perComboMove: 3, // умножается на длину комбо
  bossDefeated: 30,
};
