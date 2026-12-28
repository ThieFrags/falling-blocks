// Общая подготовка партии для тестов правил.
import { vi } from 'vitest';
import { seededRandom, setRandomSource } from '../src/core/random';
import { boss, game } from '../src/core/state';
import { resetGame } from '../src/engine/game';
import { createPiece } from '../src/engine/pieces';

export type Cell = string | null;
export const I = 0,
  O = 1,
  T = 2;

// новая партия в выбранном паке; случайность всегда одна и та же
export function startMatch(pack = 'classic') {
  vi.clearAllMocks();
  setRandomSource(seededRandom(1));
  Object.assign(boss, { mode: 'campaign', round: 0 });
  Object.assign(game, { pack, state: 'play' });
  resetGame();
}

// поле по рисунку: нижние ряды, точка это пусто, остальное мусор
export function setField(...rows: string[]) {
  const filled = rows.map(r => [...r].map((c): Cell => (c === '.' ? null : 'junk')));
  const empty = Array.from({ length: 20 - rows.length }, () => Array<Cell>(10).fill(null));
  Object.assign(game, { grid: [...empty, ...filled] });
}

export interface Piece {
  m: number[][];
  t: number;
  c: string;
  x: number;
  y: number;
  s: number;
  prank?: string;
}
// фигура на поле; типы состояния появятся вместе с переводом core/state на TypeScript
export const piece = () => game.piece as unknown as Piece;

export const field = () => game.grid as Cell[][];
export const filledCells = () => field().flat().filter(Boolean).length;

export function putPiece(t: number, x: number, y: number, extra: object = {}) {
  Object.assign(game, { piece: { ...createPiece(t), x, y, ...extra } });
}
