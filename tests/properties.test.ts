// Правила, которые верны для любого поля и любых нажатий: fast-check сам ищет случай, где они ломаются.
import * as fc from 'fast-check';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Cell } from '../src/domain/types';
import { COLORS } from '../src/domain/config/shared/piece-shapes';
import { game } from '../src/domain/state/state';
import { removeCells } from '../src/domain/engine/board';
import { movePiece, rotate180, rotatePiece } from '../src/domain/engine/movement';
import { collides } from '../src/domain/engine/pieces';
import { clearRows } from '../src/domain/engine/resolve';
import { field, piece, putPiece, startMatch, filledCells } from './helpers';

beforeEach(() => startMatch());

const cell = fc.constantFrom<Cell>(null, null, 'junk', ...COLORS);
const grid = fc.array(fc.array(cell, { minLength: 10, maxLength: 10 }), { minLength: 20, maxLength: 20 });
const isWhole = () => field().length === 20 && field().every(r => r.length === 10);

describe('фигура', () => {
  const moves = {
    left: () => movePiece(-1),
    right: () => movePiece(1),
    turn: () => rotatePiece(1),
    back: () => rotatePiece(-1),
    half: () => rotate180(),
  };

  it('никакие нажатия не заводят её в стену или блок', async () => {
    await fc.assert(
      fc.property(
        grid,
        fc.integer({ min: 0, max: 6 }),
        fc.integer({ min: -1, max: 8 }),
        fc.integer({ min: 0, max: 17 }),
        fc.array(fc.constantFrom(...(Object.keys(moves) as (keyof typeof moves)[])), { maxLength: 30 }),
        (cells, t, x, y, keys) => {
          // вокруг фигуры свободно, дальше что угодно
          const around = cells.map((r, j) =>
            r.map((c, i) => (Math.hypot(i - x - 1, j - y - 1) < 3 ? null : c)),
          );
          Object.assign(game, { grid: around });
          putPiece(t, x, y);
          fc.pre(!collides(piece().m, x, y));
          for (const key of keys) {
            moves[key]();
            expect(collides(piece().m, piece().x, piece().y)).toBe(false);
            expect(piece().m.flat().filter(Boolean)).toHaveLength(4);
          }
        },
      ),
      { numRuns: 500 },
    );
  });
});

describe('поле', () => {
  it('после удаления клеток столбцы оседают, а остальное не теряется', async () => {
    await fc.assert(
      fc.property(
        grid,
        fc.uniqueArray(fc.integer({ min: 0, max: 199 }), { maxLength: 60 }),
        (cells, picks) => {
          Object.assign(game, { grid: structuredClone(cells) });
          removeCells(picks.map(n => [n % 10, Math.floor(n / 10)]));
          expect(isWhole()).toBe(true);
          for (let x = 0; x < 10; x++) {
            const kept = cells
              .map((r, y) => ({ c: r[x], gone: picks.includes(y * 10 + x) }))
              .filter(o => !o.gone);
            const column = field().map(r => r[x]);
            expect(column.slice(20 - kept.length)).toEqual(kept.map(o => o.c));
            expect(column.slice(0, 20 - kept.length).every(c => c === null)).toBe(true);
          }
        },
      ),
    );
  });

  it('собранные ряды исчезают, размер поля прежний', async () => {
    await fc.assert(
      fc.property(
        grid,
        fc.uniqueArray(fc.integer({ min: 0, max: 19 }), { minLength: 1, maxLength: 4 }),
        (cells, rows) => {
          const full = cells.map((r, y) => (rows.includes(y) ? r.map(c => c ?? 'junk') : r));
          Object.assign(game, { grid: structuredClone(full), lines: 0 });
          const before = filledCells();
          clearRows(rows.sort((a, b) => a - b));
          expect(isWhole()).toBe(true);
          expect(filledCells()).toBe(before - rows.length * 10);
          expect(game.lines).toBe(rows.length);
        },
      ),
    );
  });
});
