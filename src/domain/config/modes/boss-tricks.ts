/** приёмы боссов на засечках здоровья: битва с боссом, рогалик, «Подъём» */
import { PIECE } from '../shared/piece-shapes';

// Сколько засечек на здоровье: boss.notches в shared/difficulty-levels.
// warningMs: сколько босс готовится у всех на виду; restMs: не меньше стольких мс от приёма до подготовки следующего
export const BOSS_TRICK = { warningMs: 2000, restMs: 6000 };

// Подмена Гада: метит фигуру в «Дальше» и через warningMs меняет её на зигзаг.
// Место в очереди считаем с нуля: ближайшую не трогает, её всё равно не успеть обдумать.
export const PIECE_SWAP = {
  warningMs: 5000,
  flashMs: 700, // вспышка на подменённой, на игру не влияет
  fromPlace: 1,
  toPlace: 3,
  favourites: [PIECE.I, PIECE.T, PIECE.L, PIECE.J, PIECE.O], // что портит в первую очередь
  zigzags: [PIECE.S, PIECE.Z],
};
