/** викторина забега */
import { shuffle } from '../common/random';
import { resources } from '../common/utils';
import { RELICS, UPGRADES } from '../content/cards';
import { emit } from '../events/events';
import { game, quiz, run } from '../state/state';
import { difficulty } from '../rules/difficulty';
import { hasRelic, perk } from '../rules/perks';
import { closeChoice } from './choice';
import { openDoors } from './doors';
import { burnBottomRows, raiseGarbage } from './garbage';
import { nextQuestion, showQuizMistake } from './quiz';
import { banner } from './rooms';
import { gainResources } from './stock';

export function openTrivia() {
  closeChoice();
  banner('ВИКТОРИНА', 'Три вопроса. Ответ: 3 ресурса, ошибка: мусорный ряд', () => {
    run.phase = 'trivia';
    run.trivia = { asked: 0, right: 0 };
    quiz.deck = [];
    askTrivia();
  });
}

export function askTrivia() {
  game.state = 'quiz';
  nextQuestion();
  if (quiz.options.length) giveHints();
  emit('quizOpened');
}

export function answerTrivia(right: boolean) {
  const t = run.trivia;
  if (!t) return;
  t.asked++;
  if (right) {
    t.right++;
    emit('bonus', 'Верно!');
    if (hasRelic('genius')) burnBottomRows(1);
  } else showQuizMistake();
  emit('quizClosed');
  if (t.asked < 3) {
    askTrivia();
    return;
  }
  const wrong = 3 - t.right;
  run.trivia = null;
  run.phase = 'done';
  game.state = 'play';
  gainResources(t.right * 3);
  run.lucky = wrong === 0; // без ошибок следующая карточка на выбор из четырёх
  banner(
    `ВЕРНО ${t.right} ИЗ 3`,
    wrong
      ? `Плюс ${resources(t.right * 3)}, мусорных рядов: ${wrong}`
      : 'Плюс 9 ресурсов, а следующий выбор из четырёх',
    () => {
      if (wrong) raiseGarbage(wrong + difficulty().run.garbage + (difficulty().quizGarbage ?? 0));
      if (game.state !== 'over') openDoors();
    },
  );
}

// подсказки: каждая причмочка убирает один неверный вариант
function giveHints() {
  const helpers = [
    ...Array.from({ length: perk('hint') }, () => UPGRADES.hint),
    ...(hasRelic('genius') ? [RELICS.genius] : []),
  ];
  const wrong = shuffle(quiz.options.map((o, i) => (o === quiz.solution ? -1 : i)).filter(i => i >= 0));
  emit(
    'hintsGiven',
    helpers.slice(0, wrong.length).map((by, k) => ({ option: wrong[k], by })),
  );
}
