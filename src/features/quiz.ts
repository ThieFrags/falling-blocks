/** замок, вопросы и серия ответов */
import type { Action, PackKey } from '../types';
import { PACKS } from '../data/packs';
import { run, settings, game, quiz, input, landing } from '../core/state';
import { RUN_QUIZ } from '../data/cards';
import { isBossFight, damageBoss, healBoss } from './boss';
import { dice, shuffle } from '../core/random';
import { LOCK_CHANCE_STEP } from '../config/rules';
import { makeCraftQuestion } from './craft';
import { renderCraftQuestion, renderQuestion, showQuizPanel, hideQuizPanel } from '../ui/quiz-panel';
import { fallInterval } from './difficulty';
import { showMistake, showBonus } from '../ui/messages';
import { answerTrivia } from './run';
import { drawGame } from '../render/board';
import { performAction } from '../engine/game';
import { BOSS_DAMAGE, BOSS_HEAL } from '../data/bosses';
import { laser } from './bonuses';
import { slamPiece } from '../engine/board';

// откуда берём вопросы: в битве их выбирают отдельно
export const quizPack = () =>
  PACKS[run.active ? RUN_QUIZ[run.floor - 1] : isBossFight() ? (settings.bossQuiz as PackKey) : game.pack];

// вопросы без повторов, пока не пройдут все
export const drawQuestion = () => {
  if (!quiz.deck.length) quiz.deck = shuffle([...quizPack().pool!]);
  return quiz.deck.pop()!;
};

// псевдорандом: чем дольше не было вопроса, тем выше шанс
export function rollQuizLock() {
  if (++quiz.dry * LOCK_CHANCE_STEP > dice()) {
    quiz.dry = 0;
    return true;
  }
  return false;
}

export const isLocked = () => quiz.locked && game.piece.t !== 1;

export function nextQuestion() {
  quiz.options = [];
  quiz.craft = null;
  if (quizPack() === PACKS.craft) {
    makeCraftQuestion();
    renderCraftQuestion();
    return;
  }
  const [question, right, ...wrong] = drawQuestion();
  quiz.solution = right;
  quiz.options = shuffle([right, ...wrong]);
  renderQuestion(quizTitle(quizPack().title), question);
}

export function openQuiz(action: Action) {
  quiz.pending = action;
  game.state = 'quiz';
  input.dirs = [];
  input.soft = false;
  nextQuestion();
  showQuizPanel();
}

// ошибка, отмена и упавшая фигура сбрасывают серию
export function closeQuiz(answered?: boolean) {
  if (!answered) quiz.streak = 0;
  game.fallTime = Math.min(game.fallTime, fallInterval() / 2);
  landing.time = 0;
  hideQuizPanel();
  game.state = 'play';
}

// сколько приземлившаяся фигура ждёт ответа
export const quizPatience = () => (quiz.craft?.mode === 'full' ? 12000 : 5000);

export const quizTitle = (text?: string) =>
  run.trivia ? `Викторина, вопрос ${run.trivia.asked + 1} из 3` : text;

export function showQuizMistake() {
  if (quiz.craft?.mode === 'full')
    showMistake('Неверно! Правильный крафт: ' + quiz.craft.name, quiz.craft.cells);
  else showMistake('Неверно! Ответ: ' + quiz.solution);
}

// «Отмена»: в викторине это неверный ответ
export function cancelQuiz() {
  if (run.trivia) answerTrivia(false);
  else closeQuiz();
  drawGame();
}

export function reply(value: string) {
  if (game.state !== 'quiz') return;
  const right = value === quiz.solution;
  if (run.trivia) answerTrivia(right);
  else if (right) answerRight();
  else answerWrong();
}

export function answerRight() {
  quiz.locked = false;
  closeQuiz(true);
  quiz.streak++;
  performAction(quiz.pending!);
  damageBoss(BOSS_DAMAGE.answer);
  if (quiz.streak === 3) {
    quiz.slowLeft = 20000;
    showBonus('Серия 3! Замедление на 20 секунд');
  } else if (quiz.streak >= 5 && game.state === 'play') {
    quiz.streak = 0;
    laser();
  }
  drawGame();
}

// ошибка: фигура падает как есть и сразу фиксируется
export function answerWrong() {
  showQuizMistake();
  quiz.locked = false;
  closeQuiz();
  healBoss(BOSS_HEAL.mistake);
  slamPiece();
  drawGame();
}
