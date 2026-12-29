/** замок на фигуре и терпение вопроса */
import { PIECE } from '../config/shared/piece-shapes';
import { ANSWER_TIME } from '../config/modes/quiz-questions';
import { game, quiz } from '../state/state';

export const isLocked = () => quiz.locked && game.piece.t !== PIECE.O;

// вариант, который убрала подсказка: выбрать его нельзя
export const isRuledOut = (option: number) => quiz.hints.some(hint => hint.option === option);

// сколько приземлившаяся фигура ждёт ответа
export const quizPatience = () =>
  quiz.craft?.mode === 'full' ? ANSWER_TIME.fullCraftMs : ANSWER_TIME.usualMs;
