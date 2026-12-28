/** трофеи боссов */
import type { Point } from '../types';
import { emit } from '../events/events';
import { game, run } from '../state/state';
import { hasTrophy } from '../rules/perks';
import { tntPiece } from '../engine/pieces';
import { gainResources } from './stock';

// трофей Кристаллыча: сброс с высоты ломает мусор прямо под фигурой
export function smashJunk() {
  if (!hasTrophy('golem') || game.piece.tnt) return;
  const p = game.piece,
    cells = p.m
      .flatMap((r, j) => r.map((v, i): Point | null => (v ? [p.x + i, p.y + j + 1] : null)))
      .filter(cell => cell !== null)
      .filter(cell => game.grid[cell[1]]?.[cell[0]] === 'junk');
  emit('sparks', cells);
  cells.forEach(([x, y]) => (game.grid[y][x] = null));
}

// трофей Баобабыча: ресурсы за каждые 8 рядов
export function growAcorn() {
  if (!hasTrophy('tree')) return;
  run.acornAt ??= game.lines;
  while (game.lines - run.acornAt >= 8) {
    run.acornAt += 8;
    gainResources(4);
  }
}

// трофей Вольта: каждая двенадцатая фигура превращается в динамит
export function trophyTnt() {
  if (!hasTrophy('robot') || game.pieces % 12) return;
  game.queue.unshift(game.piece);
  game.piece = tntPiece(4, 0);
}
