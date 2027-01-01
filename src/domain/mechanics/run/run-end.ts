/** жизни и конец забега */
import { BOARD_ROWS } from '../../config/shared/board-size';
import { HEART_LOSS_BURN, RUN_FLOORS } from '../../config/modes/rogue-floors';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { loadNumber, save } from '../../ports/saves';
import { boss, game, run } from '../../state/state';
import { difficulty } from '../../rules/difficulty';
import { hasRelic, perk } from '../../rules/perks';
import { cellsWhere, topRow } from '../../engine/board';
import { achieve } from '../match/achievements';
import { winClimb } from './climb';
import { saveRecord } from '../match/record';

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
    cut = Math.max(HEART_LOSS_BURN.minRows, top + Math.ceil((BOARD_ROWS - top) * HEART_LOSS_BURN.share)),
    burnt = cellsWhere((c, x, y) => c && y < cut);
  emit('sparks', burnt);
  burnt.forEach(([x, y]) => (game.grid[y][x] = null));
  if (perk('breather')) run.calmLeft = UPGRADES_POWER.breather.ms;
  emit('heartLost');
  emit('bonus', 'Минус сердце! Верх поля сгорел');
  game.state = 'play';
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
