/** рекорд */
import { game } from '../core/state';
import { save } from '../core/storage';

// true, если это новый рекорд
export function saveRecord() {
  if (game.score <= game.best) return false;
  game.best = game.score;
  save('best', game.best);
  return true;
}
