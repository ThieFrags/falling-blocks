/** ответы игрока на вопросы */
import { seconds } from '../../common/utils';
import { QUIZ_STREAK } from '../../config/modes/quiz-questions';
import { emit } from '../../events/events';
import { game, quiz } from '../../state/state';
import { slamPiece } from '../../engine/lock';
import { performAction } from '../match/actions';
import { laser } from '../tools/bonuses';
import { matches } from './craft';
import { closeQuiz, showQuizMistake } from './quiz';

export function reply(value: string) {
  if (game.state !== 'quiz') return;
  const right = value === quiz.solution;
  if (right) answerRight();
  else answerWrong();
}

export function answerRight() {
  quiz.locked = false;
  quiz.skipsInRow = 0;
  closeQuiz(true);
  quiz.streak++;
  performAction(quiz.pending!);
  if (quiz.streak === QUIZ_STREAK.slowdownAt) {
    quiz.slowLeft = QUIZ_STREAK.slowdownMs;
    quiz.hasteLeft = 0;
    emit('bonus', `Серия ${QUIZ_STREAK.slowdownAt}! Замедление на ${seconds(QUIZ_STREAK.slowdownMs)}`);
  } else if (quiz.streak >= QUIZ_STREAK.laserAt && game.state === 'play') {
    quiz.streak = 0;
    emit('bonus', `Серия ${QUIZ_STREAK.laserAt}! Лазер сожжёт нижний ряд`);
    laser();
  }
}

// ошибка: фигура падает как есть и сразу фиксируется
export function answerWrong() {
  showQuizMistake();
  quiz.locked = false;
  quiz.skipsInRow = 0;
  closeQuiz();
  slamPiece();
}

export function submitCraft() {
  if (game.state !== 'quiz' || quiz.craft?.mode !== 'full') return;
  if (!quiz.craft.placed.some(Boolean)) return; // пустую сетку не считаем ошибкой
  const right = matches(quiz.craft.placed, quiz.craft.shape);
  if (right) answerRight();
  else answerWrong();
}
