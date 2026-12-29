/** вопросы: колода, окно, серия */
import type { Action, PackKey } from '../../types';
import { dice, shuffle } from '../../common/random';
import { QUIZ_LOCK } from '../../config/modes/quiz-questions';
import { RUN_QUIZ } from '../../config/modes/rogue-floors';
import { TRIVIA } from '../../config/modes/rogue-rooms';
import { PACKS } from '../../content/packs';
import { emit } from '../../events/events';
import { game, input, landing, quiz, run, settings } from '../../state/state';
import { isBossFight } from '../../rules/boss';
import { fallInterval } from '../../rules/difficulty';
import { makeCraftQuestion } from './craft';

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
  if (++quiz.dry * QUIZ_LOCK.chanceStep > dice()) {
    quiz.dry = 0;
    return true;
  }
  return false;
}

export function nextQuestion() {
  Object.assign(quiz, { options: [], craft: null, hints: [] });
  if (quizPack() === PACKS.craft) {
    makeCraftQuestion(drawQuestion());
    return;
  }
  const [question, right, ...wrong] = drawQuestion();
  quiz.solution = right;
  quiz.options = shuffle([right, ...wrong]);
  quiz.title = quizTitle(quizPack().title) ?? '';
  quiz.question = question;
}

export function openQuiz(action: Action) {
  quiz.pending = action;
  game.state = 'quiz';
  input.dirs = [];
  input.soft = false;
  nextQuestion();
  emit('quizOpened');
}

// ошибка, отмена и упавшая фигура сбрасывают серию
export function closeQuiz(answered?: boolean) {
  if (!answered) quiz.streak = 0;
  game.fallTime = Math.min(game.fallTime, fallInterval() / 2);
  landing.time = 0;
  emit('quizClosed');
  game.state = 'play';
}

export const quizTitle = (text?: string) =>
  run.trivia ? `Викторина, вопрос ${run.trivia.asked + 1} из ${TRIVIA.questions}` : text;

export function showQuizMistake() {
  if (quiz.craft?.mode === 'full')
    emit('mistake', {
      text: 'Неверно! Правильный крафт: ' + quiz.craft.name,
      cells: quiz.craft.cells,
    });
  else emit('mistake', { text: 'Неверно! Ответ: ' + quiz.solution, cells: null });
}
