/** вопросы: колода, окно, серия */
import type { Action } from '../../types';
import { dice, shuffle } from '../../common/random';
import { QUIZ_LOCK } from '../../config/modes/quiz-questions';
import { TOPICS } from '../../content/topics';
import { emit } from '../../events/events';
import { game, input, landing, quiz } from '../../state/state';
import { fallInterval } from '../../rules/difficulty';
import { makeCraftQuestion } from './craft';

const quizTopic = () => TOPICS[game.topic!];

// вопросы без повторов, пока не пройдут все
export const drawQuestion = () => {
  if (!quiz.deck.length) quiz.deck = shuffle([...quizTopic().pool]);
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
  Object.assign(quiz, { options: [], craft: null });
  if (quizTopic() === TOPICS.craft) {
    makeCraftQuestion(drawQuestion());
    return;
  }
  const [question, right, ...wrong] = drawQuestion();
  quiz.solution = right;
  quiz.options = shuffle([right, ...wrong]);
  quiz.title = quizTopic().title;
  quiz.question = question;
}

// Вопрос закреплён за фигурой: закрыл и открыл снова, а он тот же, и время на ответ идёт дальше.
// Иначе «Отменой» можно выбирать вопрос полегче.
export function openQuiz(action: Action) {
  quiz.pending = action;
  game.state = 'quiz';
  input.dirs = [];
  input.soft = false;
  if (!quiz.isAsked) {
    Object.assign(quiz, { isAsked: true, waited: 0 });
    nextQuestion();
  }
  emit('quizOpened');
}

// Спрятать вопрос без ответа: «Отмена», окно поверх игры, скрытая вкладка.
// Таймеры фигуры не трогаем: иначе, открывая и закрывая вопрос, её можно держать в воздухе.
export function hideQuiz() {
  quiz.streak = 0;
  emit('quizClosed');
  game.state = 'play';
}

// ответил или фигура уже легла; ошибка и упавшая фигура сбрасывают серию
export function closeQuiz(answered?: boolean) {
  if (!answered) quiz.streak = 0;
  quiz.isAsked = false;
  game.fallTime = Math.min(game.fallTime, fallInterval() / 2);
  landing.time = 0;
  emit('quizClosed');
  game.state = 'play';
}

export function showQuizMistake() {
  if (quiz.craft?.mode === 'full')
    emit('mistake', {
      text: 'Неверно! Правильный крафт: ' + quiz.craft.name,
      cells: quiz.craft.cells,
    });
  else emit('mistake', { text: 'Неверно! Ответ: ' + quiz.solution, cells: null });
}
