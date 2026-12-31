// Пропущенный вопрос: фигура легла с замком, а ответа не было. Правила в docs/BEHAVIOR.md.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SKIP_PENALTY } from '../src/domain/config/modes/quiz-questions';
import { stage } from '../src/domain/ports/ports';
import type { Cue } from '../src/domain/ports/ports';
import { game, quiz, settings } from '../src/domain/state/state';
import { skipWarning } from '../src/domain/rules/skips';
import { lockPiece, tickLanding } from '../src/domain/engine/lock';
import { performAction } from '../src/domain/mechanics/match/actions';
import { suspendGame, togglePause } from '../src/domain/mechanics/match/match';
import { reply, submitCraft } from '../src/domain/mechanics/questions/answers';
import { hideQuiz, nextQuestion } from '../src/domain/mechanics/questions/quiz';
import { I, O, T, field, putPiece, setField, startMatch } from './helpers';

const junk = () => field().filter(row => row.includes('junk')).length;
// знаки «STOP», которые попросила логика, по порядку
type StopCue = Extract<Cue, { kind: 'stop' }>;
const stops = () =>
  vi.mocked(stage.play).mock.calls.filter(([cue]) => cue.kind === 'stop') as [StopCue, (() => void)?][];
const effects = () => stops().at(-1)?.[0].effects;

// фигура с замком лежит на дне чистого поля
function lockedPiece(t = T) {
  Object.assign(game, { state: 'play', grid: game.grid.map(row => row.map(() => null)) });
  putPiece(t, 3, t === I ? 19 : 18);
  quiz.locked = true;
}
const skip = () => {
  lockedPiece();
  lockPiece();
};
const wrongAnswer = () => quiz.options.find(option => option !== quiz.solution)!;

beforeEach(() => {
  settings.quizTopic = 'nature';
  vi.mocked(stage.play).mockClear();
});

describe('что считается пропуском', () => {
  beforeEach(() => {
    startMatch('quiz');
  });

  it('вопрос не открыли', () => {
    skip();
    expect(junk()).toBe(1);
    expect(quiz).toMatchObject({ skipped: 1, skipsInRow: 1, missed: false });
    expect(effects()).toEqual(['+1 мусорный ряд', 'Падение ×1,3 на 15 секунд']);
  });

  it('открыли и отменили', () => {
    lockedPiece();
    performAction('rot');
    hideQuiz();
    expect(quiz.skipped).toBe(0); // фигура ещё падает, можно открыть снова
    lockPiece();
    expect(quiz.skipped).toBe(1);
  });

  it('открыли и не успели', () => {
    lockedPiece();
    performAction('rot');
    expect(game.state).toBe('quiz');
    for (let ms = 0; ms < 6000 && !quiz.skipped; ms += 16) tickLanding(16);
    expect(quiz.skipped).toBe(1);
    expect(game.state).toBe('play');
  });

  it('ошибка это ответ', () => {
    lockedPiece();
    performAction('rot');
    reply(wrongAnswer());
    expect([quiz.skipped, junk(), quiz.hasteLeft]).toEqual([0, 0, 0]);
    expect(stops()).toEqual([]);
  });

  it('верный ответ', () => {
    lockedPiece();
    performAction('drop');
    reply(quiz.solution!);
    expect([quiz.skipped, junk()]).toEqual([0, 0]);
  });

  it('квадрат и фигура без замка', () => {
    lockedPiece(O);
    lockPiece();
    lockedPiece();
    quiz.locked = false;
    lockPiece();
    expect(quiz.skipped).toBe(0);
  });

  it('динамит вместо фигуры: сначала вопрос, потом взрыв без штрафа', () => {
    lockedPiece();
    game.piece.y = 5;
    performAction('tnt'); // ресурсов нет, предмет не сработал
    quiz.locked = false;
    game.piece = { ...game.piece, tnt: true, m: [[1]] };
    lockPiece();
    expect(quiz.skipped).toBe(0);
  });

  it('полный крафт: ошибка это ответ, отмена нет', () => {
    settings.quizTopic = 'craft';
    startMatch('quiz');
    lockedPiece();
    performAction('rot');
    for (let i = 0; i < 200 && quiz.craft?.mode !== 'full'; i++) {
      nextQuestion();
    }
    if (quiz.craft?.mode !== 'full') throw new Error('полный крафт не выпал');
    const wrong = quiz.craft.items.find(item => !quiz.craft!.cells.includes(item))!;
    quiz.craft.placed[0] = wrong;
    submitCraft();
    expect(quiz.skipped).toBe(0);
    skip();
    expect(quiz.skipped).toBe(1);
  });

  it('пауза и свёрнутая вкладка сами по себе не штрафуют', () => {
    lockedPiece();
    performAction('rot');
    suspendGame();
    expect([game.state, quiz.skipped, quiz.locked]).toEqual(['pause', 0, true]);
    togglePause();
    expect(quiz.skipped).toBe(0);
  });
});

describe('штраф', () => {
  beforeEach(() => {
    startMatch('quiz');
  });

  it('растёт за пропуски подряд и останавливается на трёх рядах', () => {
    const rows = [1, 2, 3, 4].map(() => {
      expect(skipWarning()).toContain('Пропустишь: ' + SKIP_PENALTY.rows[Math.min(quiz.skipsInRow, 2)]);
      skip();
      return junk();
    });
    expect(rows).toEqual([1, 2, 3, 3]);
  });

  it('знак с каждым пропуском подряд злее, а дольше висит только первый за партию', () => {
    const signs = [1, 2, 3, 4].map(() => {
      skip();
      const { title, isLong } = stops().at(-1)![0];
      return [title, isLong];
    });
    expect(signs).toEqual([
      ['Аболтус! Вопрос пропущен', true],
      ['Опять? Аболтус!', false],
      ['Аболтус пропускает все вопросы', false],
      ['Аболтус пропускает все вопросы', false],
    ]);
    lockedPiece();
    performAction('rot');
    reply(wrongAnswer());
    skip();
    expect(stops().at(-1)![0]).toMatchObject({ title: 'Аболтус! Вопрос пропущен', isLong: false });
  });

  it('на знаке столько рядов, сколько поднялось', () => {
    skip();
    skip();
    expect(junk()).toBe(2);
    expect(effects()).toEqual(['+2 мусорных ряда', 'Падение ×1,3 на 15 секунд']);
  });

  it.each([
    ['верный', () => quiz.solution!],
    ['неверный', wrongAnswer],
  ])('%s ответ начинает счёт заново', (_, answer) => {
    skip();
    skip();
    lockedPiece();
    performAction('rot');
    reply(answer());
    expect(quiz.skipsInRow).toBe(0);
    skip();
    expect(junk()).toBe(1);
  });

  it('ускорение не складывается, снимает замедление, а серия снимает его', () => {
    quiz.slowLeft = 9000;
    skip();
    skip();
    expect(quiz).toMatchObject({ hasteLeft: SKIP_PENALTY.hasteMs, slowLeft: 0, streak: 0 });
    quiz.streak = 2;
    lockedPiece();
    performAction('rot');
    reply(quiz.solution!);
    expect(quiz.hasteLeft).toBe(0);
    expect(quiz.slowLeft).toBeGreaterThan(0);
  });

  it('новая фигура появляется над поднятым мусором, и мусор может закончить партию', () => {
    lockedPiece();
    setField(...Array(17).fill('xxxx.xxxxx'));
    putPiece(I, 3, 2);
    quiz.locked = true;
    quiz.skipsInRow = 2;
    lockPiece();
    expect(game.state).toBe('over');
    expect(quiz.skipped).toBe(1);
  });

  it('партия закончилась самой фигурой: штрафа нет, и в новую он не переходит', () => {
    lockedPiece();
    setField(...Array(20).fill('xxxx.xxxxx'));
    putPiece(T, 3, -2);
    quiz.locked = true;
    lockPiece();
    expect(game.state).toBe('over');
    expect(quiz.skipped).toBe(0);
    startMatch('quiz');
    expect(quiz).toMatchObject({ skipped: 0, skipsInRow: 0, hasteLeft: 0 });
    expect(junk()).toBe(0);
  });

  it('без вопросов штрафовать не за что', () => {
    startMatch('classic');
    for (let i = 0; i < 30; i++) {
      game.grid = game.grid.map(row => row.map(() => null));
      lockPiece();
    }
    expect([quiz.skipped, junk()]).toEqual([0, 0]);
  });
});
