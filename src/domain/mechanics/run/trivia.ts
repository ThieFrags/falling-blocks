/** викторина забега */
import { shuffle } from '../../common/random';
import { plural, resources, seconds } from '../../common/utils';
import { TRIVIA } from '../../config/modes/rogue-rooms';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { RELICS, UPGRADES } from '../../content/cards';
import { emit } from '../../events/events';
import { stage } from '../../ports/ports';
import { game, quiz, run } from '../../state/state';
import { difficulty } from '../../rules/difficulty';
import { hasRelic, perk } from '../../rules/perks';
import { closeChoice } from '../rewards/choice';
import { cardsOnChoice } from '../rewards/rewards';
import { openDoors } from './doors';
import { burnBottomRows, raiseGarbage } from '../field/garbage';
import { nextQuestion, showQuizMistake } from '../questions/quiz';
import { banner } from './rooms';
import { gainResources } from '../tools/stock';

const junkRows = (n: number) => plural(n, 'мусорный ряд', 'мусорных ряда', 'мусорных рядов');

// сколько рядов поднимут ошибки: сложность и ступень «Подъёма» добавляют своё один раз, за первую
export const triviaGarbage = (wrong: number) =>
  wrong && wrong * TRIVIA.garbagePerMistake + difficulty().run.garbage + (difficulty().quizGarbage ?? 0);

export function openTrivia() {
  closeChoice();
  banner(
    'ВИКТОРИНА',
    `Три вопроса. Ответ: ${resources(TRIVIA.resourcesPerAnswer)}, первая ошибка: ${junkRows(triviaGarbage(1))}` +
      (difficulty().rage ? '' : '. Ни одного ответа: босс в ярости'),
    () => {
      run.phase = 'trivia';
      run.trivia = { asked: 0, right: 0, answered: 0 };
      quiz.deck = [];
      askTrivia();
    },
  );
}

export function askTrivia() {
  game.state = 'quiz';
  nextQuestion();
  if (quiz.options.length) giveHints();
  emit('quizOpened');
}

// isAnswer: «Отмена» это тоже ошибка, но не ответ
export function answerTrivia(right: boolean, isAnswer = true) {
  const t = run.trivia;
  if (!t) return;
  t.asked++;
  if (isAnswer) t.answered++;
  else quiz.skipped++;
  if (right) {
    t.right++;
    emit('bonus', 'Верно!');
    if (hasRelic('genius')) burnBottomRows(1);
  } else showQuizMistake();
  emit('quizClosed');
  if (t.asked < TRIVIA.questions) {
    askTrivia();
    return;
  }
  const wrong = TRIVIA.questions - t.right,
    earned = t.right * TRIVIA.resourcesPerAnswer;
  run.isBossAngry = !t.answered && !difficulty().rage; // на последней ступени «Подъёма» он и так в ярости
  run.trivia = null;
  run.phase = 'done';
  game.state = 'play';
  gainResources(earned);
  run.lucky = wrong === 0; // без ошибок на следующем выборе карточек больше
  const next = () => {
    if (wrong) raiseGarbage(triviaGarbage(wrong));
    if (game.state !== 'over') openDoors();
  };
  if (!t.answered) {
    emit('sound', 'prank');
    stage.play(
      { kind: 'stop', title: 'Аболтус! Пропущены все вопросы', effects: noAnswerEffects(), isLong: true },
      next,
    );
    return;
  }
  banner(
    `ВЕРНО ${t.right} ИЗ ${TRIVIA.questions}`,
    wrong
      ? `Плюс ${resources(earned)}, снизу ${junkRows(triviaGarbage(wrong))}`
      : `Плюс ${resources(earned)}, а на следующем выборе карточек: ${cardsOnChoice()}`,
    next,
  );
}

const noAnswerEffects = () => [
  '+' + junkRows(triviaGarbage(TRIVIA.questions)),
  ...(run.isBossAngry ? [`Ярость босса этажа: ${seconds(TRIVIA.noAnswerRageMs)}`] : []),
];

// подсказки: каждая причмочка убирает один неверный вариант
function giveHints() {
  const helpers = [
    ...Array.from({ length: UPGRADES_POWER.hint.wrongOptions * perk('hint') }, () => UPGRADES.hint),
    ...(hasRelic('genius') ? [RELICS.genius] : []),
  ];
  const wrong = shuffle(quiz.options.map((o, i) => (o === quiz.solution ? -1 : i)).filter(i => i >= 0));
  quiz.hints = helpers.slice(0, wrong.length).map((by, k) => ({ option: wrong[k], by }));
}
