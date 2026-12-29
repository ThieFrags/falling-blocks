// Общая подготовка партии для тестов правил.
import { vi } from 'vitest';
import type { Cell, ModeKey } from '../src/domain/types';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import { boss, game } from '../src/domain/state/state';
import { createPiece } from '../src/domain/engine/pieces';
import { resetGame } from '../src/domain/mechanics/match/match';

export const I = 0,
  O = 1,
  T = 2;

// новая партия в выбранном режиме; случайность всегда одна и та же
export function startMatch(mode: ModeKey = 'classic') {
  vi.clearAllMocks();
  setRandomSource(seededRandom(1));
  Object.assign(boss, { mode: 'campaign', round: 0 });
  Object.assign(game, { mode, state: 'play' });
  resetGame();
}

// поле по рисунку: нижние ряды, точка это пусто, остальное мусор
export function setField(...rows: string[]) {
  const filled = rows.map(r => [...r].map((c): Cell => (c === '.' ? null : 'junk')));
  const empty = Array.from({ length: 20 - rows.length }, () => Array<Cell>(10).fill(null));
  Object.assign(game, { grid: [...empty, ...filled] });
}

export const piece = () => game.piece;

export const field = () => game.grid;
export const filledCells = () => field().flat().filter(Boolean).length;

export function putPiece(t: number, x: number, y: number, extra: object = {}) {
  Object.assign(game, { piece: { ...createPiece(t), x, y, ...extra } });
}
