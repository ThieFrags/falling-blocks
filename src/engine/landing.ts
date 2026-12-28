/** фигура на опоре: задержка фиксации */
import { collides } from './pieces';
import { game, landing } from '../core/state';
import { quizPatience } from '../features/quiz';
import { LOCK_DELAY, LANDING_MOVES } from '../config/rules';
import { perk } from '../features/perks';
import { workshop } from '../features/climb';
import { lockPiece } from './board';

// Фигура на опоре: полсекунды, чтобы её подвинуть, и только потом фиксация.
// Сдвиг и поворот дают время заново, но не больше LANDING_MOVES раз, пока фигура не опустится ниже.
export const isLanded = () => collides(game.piece.m, game.piece.x, game.piece.y + 1);

export const lockDelay = () =>
  game.state === 'quiz' ? quizPatience() : LOCK_DELAY + 200 * perk('patience') + 100 * workshop('grip');

// новая фигура или новая глубина: счёт с начала
export function syncLanding() {
  if (landing.piece === game.piece && game.piece.y <= landing.depth) return;
  Object.assign(landing, { piece: game.piece, depth: game.piece.y, time: 0, moves: 0 });
}

export function refreshLanding() {
  syncLanding();
  if (!landing.time || landing.moves >= LANDING_MOVES) return;
  landing.time = 0;
  landing.moves++;
}

// true, если фигура стоит; в ритме фиксирует бит, поэтому там этот счёт не нужен
export function tickLanding(dt: number) {
  syncLanding();
  if (!isLanded()) return false;
  landing.time += dt;
  if (landing.time >= lockDelay()) lockPiece();
  return true;
}

// опуститься на клетку без фиксации
export function fallStep() {
  if (isLanded()) return false;
  game.piece.y++;
  game.lastSpin = false;
  return true;
}
