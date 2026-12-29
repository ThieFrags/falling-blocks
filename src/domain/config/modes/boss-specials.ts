/** особые атаки боссов на половине здоровья: битва с боссом, рогалик, «Подъём» */
import { PIECE } from '../shared/piece-shapes';

// Паузу между атаками сложность меняет так же, как паузу между бросками (boss.pace).
// firstPauseMs: сколько ждать после половины здоровья; retryMs: сейчас нельзя, попробовать позже
export const SPECIAL_ATTACK = { firstPauseMs: 2000, pauseMs: 14000, retryMs: 1000 };

// Гад: метит фигуру в «Дальше» и через warningMs меняет её на зигзаг.
// Место в очереди считаем с нуля: ближайшую не трогает, её всё равно не успеть обдумать.
export const PIECE_SWAP = {
  warningMs: 5000,
  flashMs: 700, // вспышка на подменённой, на игру не влияет
  fromPlace: 1,
  toPlace: 3,
  favourites: [PIECE.I, PIECE.T, PIECE.L, PIECE.J, PIECE.O], // что портит в первую очередь
  zigzags: [PIECE.S, PIECE.Z],
};
