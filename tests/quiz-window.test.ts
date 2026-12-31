// Окно вопроса: закрыть и открыть снова не значит получить другой вопрос или новое время.
import { beforeEach, describe, expect, it } from 'vitest';
import { QUESTION_PACE } from '../src/domain/config/modes/quiz-questions';
import { game, quiz, settings } from '../src/domain/state/state';
import { isLanded } from '../src/domain/engine/landing';
import { spawnPiece, tickLanding } from '../src/domain/engine/lock';
import { performAction } from '../src/domain/mechanics/match/actions';
import { suspendGame, togglePause } from '../src/domain/mechanics/match/match';
import { reply } from '../src/domain/mechanics/questions/answers';
import { placeCraftItem, selectCraftItem } from '../src/domain/mechanics/questions/craft';
import { hideQuiz, nextQuestion } from '../src/domain/mechanics/questions/quiz';
import { gravityTick } from '../src/app/composition/loop';
import { T, piece, putPiece, startMatch } from './helpers';

const FRAME = 16;

// фигура с замком на этой высоте; на 18-й она уже лежит на дне
function lockedPiece(y = 18) {
  putPiece(T, 3, y);
  Object.assign(quiz, { locked: true, isAsked: false });
  game.state = 'play';
}
const open = () => performAction('rot');
const shown = () => ({ question: quiz.question, options: quiz.options, craft: quiz.craft });
function askCraft(mode: 'missing' | 'full') {
  open();
  for (let i = 0; i < 200 && quiz.craft?.mode !== mode; i++) nextQuestion();
  if (quiz.craft?.mode !== mode) throw new Error('нужный рецепт не выпал');
}
// сколько мс фигура ждёт ответа, пока не ляжет
function waitUntilLocked() {
  const { pieces } = game;
  let ms = 0;
  while (game.pieces === pieces && ms < 60000) {
    tickLanding(FRAME);
    ms += FRAME;
  }
  return ms;
}

beforeEach(() => {
  settings.quizTopic = 'nature';
  startMatch('quiz');
});

describe('вопрос закреплён за фигурой', () => {
  it.each([
    ['отмены', hideQuiz],
    [
      'справки или скрытой вкладки',
      () => {
        suspendGame();
        togglePause();
      },
    ],
  ])('после %s он тот же', (_, hide) => {
    lockedPiece(5);
    open();
    const before = shown(),
      left = quiz.deck.length;
    hide();
    expect([game.state, quiz.locked]).toEqual(['play', true]);
    performAction('drop'); // действие можно сменить
    expect([game.state, quiz.pending]).toEqual(['quiz', 'drop']);
    expect(shown()).toEqual(before);
    expect(quiz.deck).toHaveLength(left);
  });

  it('расставленные предметы рецепта остаются на местах', () => {
    settings.quizTopic = 'craft';
    startMatch('quiz');
    lockedPiece(5);
    askCraft('full');
    selectCraftItem(0);
    placeCraftItem(4);
    const { placed } = quiz.craft as { placed: unknown[] };
    expect(placed[4]).toBeTruthy();
    hideQuiz();
    open();
    expect((quiz.craft as { placed: unknown[] }).placed).toEqual(placed);
  });

  it('у следующей фигуры вопрос новый', () => {
    lockedPiece(5);
    open();
    const { question } = quiz;
    hideQuiz();
    spawnPiece();
    expect(quiz.isAsked).toBe(false);
    lockedPiece(5);
    open();
    expect(quiz.question).not.toBe(question);
  });

  it('после ошибки тоже', () => {
    lockedPiece();
    open();
    reply(quiz.options.find(option => option !== quiz.solution)!);
    expect(quiz.isAsked).toBe(false);
  });
});

describe('время на ответ', () => {
  it('после отмены идёт дальше, а не начинается заново', () => {
    lockedPiece();
    open();
    for (let ms = 0; ms < 3000; ms += FRAME) tickLanding(FRAME);
    hideQuiz();
    open();
    const left = waitUntilLocked();
    expect(left).toBeGreaterThan(1900);
    expect(left).toBeLessThan(2100);
    expect(quiz.skipped).toBe(1);
  });

  it.each([
    ['нажатия на дне', 18],
    ['нажатия в полёте', 2],
  ])('частые отмены не держат фигуру: %s', (_, y) => {
    lockedPiece(y);
    const first = game.pieces;
    let ms = 0;
    while (game.pieces === first && ms < 60000) {
      if (game.state === 'quiz') hideQuiz();
      else open();
      gravityTick(FRAME);
      ms += FRAME;
    }
    expect(ms).toBeLessThan(25000);
  });

  it('обычный вопрос ждёт пять секунд', () => {
    lockedPiece();
    open();
    expect(waitUntilLocked()).toBeCloseTo(QUESTION_PACE.usual.waitMs, -2);
  });

  it.each([
    ['missing', 8000],
    ['full', 20000],
  ] as const)('рецепт %s ждёт дольше', (mode, waitMs) => {
    settings.quizTopic = 'craft';
    startMatch('quiz');
    lockedPiece();
    askCraft(mode);
    expect(isLanded()).toBe(true);
    const ms = waitUntilLocked();
    expect(ms).toBeGreaterThanOrEqual(waitMs);
    expect(ms).toBeLessThan(waitMs + 2 * FRAME);
  });

  it.each([
    ['missing', 1500],
    ['full', 2500],
  ] as const)('пока решают рецепт %s, фигура падает медленнее', (mode, pauseMs) => {
    settings.quizTopic = 'craft';
    startMatch('quiz');
    lockedPiece(2);
    askCraft(mode);
    game.fallTime = 0;
    const { y } = piece();
    gravityTick(pauseMs);
    expect(piece().y).toBe(y);
    gravityTick(1);
    expect(piece().y).toBe(y + 1);
  });
});
