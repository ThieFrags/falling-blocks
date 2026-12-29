/** ответы игрока на вопросы */
import { BOSS_DAMAGE, BOSS_HEAL } from '../content/bosses';
import { emit } from '../events/events';
import { game, quiz, run } from '../state/state';
import { slamPiece } from '../engine/lock';
import { performAction } from './actions';
import { laser } from './bonuses';
import { damageBoss, healBoss } from './boss';
import { matches } from './craft';
import { closeQuiz, showQuizMistake } from './quiz';
import { answerTrivia } from './trivia';

export function reply(value: string) {
  if (game.state !== 'quiz') return;
  const right = value === quiz.solution;
  if (run.trivia) answerTrivia(right);
  else if (right) answerRight();
  else answerWrong();
}

// «Отмена»: в викторине это неверный ответ
export function cancelQuiz() {
  if (run.trivia) answerTrivia(false);
  else closeQuiz();
}

export function answerRight() {
  quiz.locked = false;
  closeQuiz(true);
  quiz.streak++;
  performAction(quiz.pending!);
  damageBoss(BOSS_DAMAGE.answer);
  if (quiz.streak === 3) {
    quiz.slowLeft = 20000;
    emit('bonus', 'Серия 3! Замедление на 20 секунд');
  } else if (quiz.streak >= 5 && game.state === 'play') {
    quiz.streak = 0;
    emit('bonus', 'Серия 5! Лазер сожжёт нижний ряд');
    laser();
  }
}

// ошибка: фигура падает как есть и сразу фиксируется
export function answerWrong() {
  showQuizMistake();
  quiz.locked = false;
  closeQuiz();
  healBoss(BOSS_HEAL.mistake);
  slamPiece();
}

export function submitCraft() {
  if (game.state !== 'quiz' || quiz.craft?.mode !== 'full') return;
  if (!quiz.craft.placed.some(Boolean)) return; // пустую сетку не считаем ошибкой
  const right = matches(quiz.craft.placed, quiz.craft.shape);
  if (run.trivia) answerTrivia(right);
  else if (right) answerRight();
  else answerWrong();
}
