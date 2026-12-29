/** трофеи боссов */
import type { Point } from '../../types';
import { MIDDLE_COLUMN } from '../../config/shared/board-size';
import { TROPHIES_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { game, run } from '../../state/state';
import { hasTrophy } from '../../rules/perks';
import { tntPiece } from '../../engine/pieces';
import { gainResources } from '../tools/stock';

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

// трофей Баобабыча: ресурсы за собранные ряды
export function growAcorn() {
  if (!hasTrophy('tree')) return;
  run.acornAt ??= game.lines;
  while (game.lines - run.acornAt >= TROPHIES_POWER.tree.everyRows) {
    run.acornAt += TROPHIES_POWER.tree.everyRows;
    gainResources(TROPHIES_POWER.tree.resources);
  }
}

// трофей Вольта: каждая двенадцатая (robot.every) фигура превращается в динамит
export function trophyTnt() {
  if (!hasTrophy('robot') || game.pieces % TROPHIES_POWER.robot.every) return;
  game.queue.unshift(game.piece);
  game.piece = tntPiece(MIDDLE_COLUMN, 0);
}
