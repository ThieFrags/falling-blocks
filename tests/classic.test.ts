// «Классика»: просто тетрис, всё остальное живёт в других режимах.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SCORE_POINTS } from '../src/domain/config/shared/score-points';
import { TOOLS } from '../src/domain/config/shared/tool-prices';
import { keys } from '../src/domain/common/utils';
import { listen } from '../src/domain/events/events';
import type { Listeners } from '../src/domain/events/events';
import { stage } from '../src/domain/ports/ports';
import { game, progress, quiz, tools } from '../src/domain/state/state';
import { bestScore } from '../src/domain/rules/mode';
import { toolKeys } from '../src/domain/rules/perks';
import { hooks } from '../src/domain/engine/hooks';
import { holdPiece, lockPiece, slamPiece } from '../src/domain/engine/lock';
import { makePiece } from '../src/domain/engine/pieces';
import { resolve } from '../src/domain/engine/resolve';
import { saveRecord } from '../src/domain/mechanics/match/record';
import { stockTotal } from '../src/domain/mechanics/tools/stock';
import { applyTool } from '../src/domain/mechanics/tools/tools';
import { field, filledCells, I, piece, putPiece, setField, startMatch } from './helpers';

const bonus = vi.fn();
listen({ bonus } as unknown as Listeners);

// квадрат 4×3 одного цвета: в остальных режимах взрывается
const paintGroup = () => {
  for (let y = 17; y < 20; y++) for (let x = 0; x < 4; x++) game.grid[y][x] = '#38c6ea';
};
const rainbows = () => Array.from({ length: 300 }, makePiece).filter(p => p.mark >= 0).length;

describe('в классике только фигуры и ряды', () => {
  beforeEach(() => {
    progress.done = {};
    startMatch('classic');
    bonus.mockClear();
  });

  it('ряды не дают ресурсов, предметов нет, а их клавиши молчат', () => {
    hooks.rowsCleared(4, 0, 1);
    expect(tools.stock).toEqual({ S: 0, I: 0, Y: 0 });
    expect(toolKeys()).toEqual([]);
    Object.assign(tools.stock, { S: 9, I: 9, Y: 9 });
    setField('#########.');
    const before = piece();
    for (const tool of keys(TOOLS)) applyTool(tool);
    expect([piece(), game.state, filledCells()]).toEqual([before, 'play', 9]);
    expect(stage.play).not.toHaveBeenCalled();
    expect(bonus).not.toHaveBeenCalled();
  });

  it('радужных клеток не бывает', () => {
    expect(rainbows()).toBe(0);
  });

  it('клетки одного цвета не взрываются', () => {
    paintGroup();
    resolve();
    expect(filledCells()).toBe(12);
  });

  it('очки только за ряды и сброс: ни комбо, ни T-spin', () => {
    for (let i = 0; i < 3; i++) hooks.moveFinished(true);
    game.cleared = 2;
    hooks.moveFinished(true);
    expect([game.score, game.combo]).toEqual([0, 0]);
    expect(bonus).not.toHaveBeenCalled();
    expect(progress.done).toEqual({});
  });

  it('четыре ряда палкой, уровень растёт через десять рядов', () => {
    setField(...Array<string>(4).fill('#########.'));
    game.lines = 8;
    putPiece(I, 7, 0, {
      m: [
        [0, 0, 1, 0],
        [0, 0, 1, 0],
        [0, 0, 1, 0],
        [0, 0, 1, 0],
      ],
    });
    slamPiece(SCORE_POINTS.hardDropPerCell);
    expect(filledCells()).toBe(0);
    expect([game.lines, game.level]).toEqual([12, 2]);
    expect(game.score).toBe(SCORE_POINTS.rows[4] + 16 * SCORE_POINTS.hardDropPerCell);
  });

  it('Hold и «Дальше» работают, вопросов нет', () => {
    const [first, next] = [piece().t, game.queue[0].t];
    holdPiece();
    expect([game.held!.t, piece().t]).toEqual([first, next]);
    for (let i = 0; i < 40; i++) {
      game.grid = field().map(row => row.map(() => null));
      lockPiece();
      expect(quiz.locked).toBe(false);
    }
  });
});

describe('в «Вопросах» всё по-прежнему', () => {
  beforeEach(() => startMatch('quiz'));

  it('ресурсы, предметы и радужные клетки', () => {
    hooks.rowsCleared(1, 0, 1);
    expect(stockTotal()).toBe(3);
    expect(toolKeys()).toEqual(['tnt', 'pick', 'bucket']);
    expect(rainbows()).toBeGreaterThan(0);
  });

  it('цветной взрыв и комбо', () => {
    paintGroup();
    resolve();
    expect(filledCells()).toBe(0);
    game.score = 0;
    for (let i = 0; i < 2; i++) hooks.moveFinished(false);
    expect(game.combo).toBe(2);
    expect(game.score).toBeGreaterThan(0);
  });
});

describe('рекорд', () => {
  it('у классики свой, у остальных режимов общий', () => {
    game.best = { common: 5000, classic: 0 };
    startMatch('classic');
    game.score = 700;
    expect([saveRecord(), game.best]).toEqual([true, { common: 5000, classic: 700 }]);
    startMatch('quiz');
    game.score = 900;
    expect([saveRecord(), bestScore()]).toEqual([false, 5000]);
    game.score = 6000;
    expect([saveRecord(), game.best]).toEqual([true, { common: 6000, classic: 700 }]);
  });
});
