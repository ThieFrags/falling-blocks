/** замок на фигуре и терпение вопроса */
import { game, quiz } from '../state/state';

export const isLocked = () => quiz.locked && game.piece.t !== 1;

// сколько приземлившаяся фигура ждёт ответа
export const quizPatience = () => (quiz.craft?.mode === 'full' ? 12000 : 5000);
