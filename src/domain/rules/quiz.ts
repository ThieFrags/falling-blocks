/** замок на фигуре и время на ответ */
import { PIECE } from '../config/shared/piece-shapes';
import { QUESTION_PACE } from '../config/modes/quiz-questions';
import { game, quiz } from '../state/state';

export const isLocked = () => quiz.locked && game.piece.t !== PIECE.O;

// сколько времени даёт открытый вопрос: на рецепты больше
export const questionPace = () => QUESTION_PACE[quiz.craft?.mode ?? 'usual'];
