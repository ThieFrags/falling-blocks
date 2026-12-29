/** рекорд */
import { save } from '../../ports/saves';
import { game } from '../../state/state';

// true, если это новый рекорд
export function saveRecord() {
  if (game.score <= game.best) return false;
  game.best = game.score;
  save('best', game.best);
  return true;
}
