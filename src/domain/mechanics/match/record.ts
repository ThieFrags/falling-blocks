/** рекорд: у «Классики» свой, у остальных режимов общий */
import { loadNumber, save } from '../../ports/saves';
import { game } from '../../state/state';
import { recordOf } from '../../rules/mode';

const KEYS = { common: 'best', classic: 'classic-best' } as const;

export function loadRecords() {
  game.best = { common: loadNumber(KEYS.common, 0), classic: loadNumber(KEYS.classic, 0) };
}

// true, если это новый рекорд
export function saveRecord() {
  const kind = recordOf();
  if (game.score <= game.best[kind]) return false;
  game.best[kind] = game.score;
  save(KEYS[kind], game.score);
  return true;
}
