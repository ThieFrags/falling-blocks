/** жизни и конец забега */
import { RUN_FLOORS } from '../content/cards';
import { emit } from '../events/events';
import { loadNumber, save } from '../ports/saves';
import { boss, game, run } from '../state/state';
import { difficulty } from '../rules/difficulty';
import { hasRelic } from '../rules/perks';
import { cellsWhere, topRow } from '../engine/board';
import { achieve } from './achievements';
import { winClimb } from './climb';
import { saveRecord } from './record';

// true, если жизнь потрачена и игра продолжается
export function spendLife() {
  if (!run.active) return false;
  run.lives--;
  if (run.lives < 1 && hasRelic('breath') && !run.breathUsed) {
    run.breathUsed = true;
    run.lives = 1;
  }
  if (run.lives < 1) return false;
  const top = topRow(),
    cut = Math.max(12, top + Math.ceil((20 - top) / 2)),
    burnt = cellsWhere((c, x, y) => c && y < cut);
  emit('sparks', burnt);
  burnt.forEach(([x, y]) => (game.grid[y][x] = null));
  emit('heartLost');
  emit('bonus', 'Минус сердце! Верх поля сгорел');
  game.state = 'play';
  emit('runChanged');
  return true;
}

export function finishRun(won: boolean) {
  if (run.climb) {
    if (won) winClimb();
  } else save('run-best', Math.max(loadNumber('run-best', 0), won ? RUN_FLOORS + 1 : run.floor));
  if (won) achieve('winner');
  game.state = 'over';
  if (!won) emit('sound', 'doom');
  boss.items = [];
  game.score = Math.round(game.score * difficulty().run.score);
  emit('runFinished', { won, record: saveRecord() });
}
