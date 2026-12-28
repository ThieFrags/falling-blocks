/** фигура на опоре: сколько ещё ждать */
import { LANDING_MOVES, LOCK_DELAY } from '../config/rules';
import { game, landing } from '../state/state';
import { workshop } from '../rules/climb';
import { perk } from '../rules/perks';
import { quizPatience } from '../rules/quiz';
import { collides } from './pieces';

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

// опуститься на клетку без фиксации
export function fallStep() {
  if (isLanded()) return false;
  game.piece.y++;
  game.lastSpin = false;
  return true;
}
