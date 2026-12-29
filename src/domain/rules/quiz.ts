/** замок на фигуре и терпение вопроса */
import { game, quiz } from '../state/state';

export const isLocked = () => quiz.locked && game.piece.t !== 1;

// вариант, который убрала подсказка: выбрать его нельзя
export const isRuledOut = (option: number) => quiz.hints.some(hint => hint.option === option);

// сколько приземлившаяся фигура ждёт ответа
export const quizPatience = () => (quiz.craft?.mode === 'full' ? 12000 : 5000);
