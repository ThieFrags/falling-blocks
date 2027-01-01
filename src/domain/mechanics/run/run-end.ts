/** жизни и конец забега */
import { BOARD_ROWS } from '../../config/shared/board-size';
import { HEART_LOSS_BURN } from '../../config/modes/rogue-floors';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { boss, game, run } from '../../state/state';
import { difficulty } from '../../rules/difficulty';
import { hasFusion } from '../../rules/fusions';
import { hasRelic, perk } from '../../rules/perks';
import { cellsWhere, topRow } from '../../engine/board';
import { achieve } from '../match/achievements';
import { winClimb } from './climb';
import { fillFury } from '../tools/fury';
import { dropRun } from './run-save';
import { saveRecord } from '../match/record';
import { saveRunBest } from './run-best';

// true, если сердце потрачено и игра продолжается
function takeHeart() {
  run.lives--;
  if (run.lives < 1 && hasRelic('breath') && !run.breathUsed) {
    run.breathUsed = true;
    run.lives = 1;
  }
  return run.lives > 0;
}

// что причмочки дают взамен потерянного сердца: «Отдышаться» и «Последняя капля»
function comfort() {
  if (perk('breather')) run.calmLeft = UPGRADES_POWER.breather.ms;
  if (hasFusion('lastDrop')) fillFury();
}

export function spendLife() {
  if (!run.active || !takeHeart()) return false;
  const top = topRow(),
    cut = Math.max(HEART_LOSS_BURN.minRows, top + Math.ceil((BOARD_ROWS - top) * HEART_LOSS_BURN.share)),
    burnt = cellsWhere((c, x, y) => c && y < cut);
  emit('sparks', burnt);
  burnt.forEach(([x, y]) => (game.grid[y][x] = null));
  comfort();
  emit('heartLost');
  emit('bonus', 'Минус сердце! Верх поля сгорел');
  game.state = 'play';
  return true;
}

// у легенды поле своё, его очищает сама арена
export function spendLegendHeart() {
  if (!takeHeart()) return false;
  comfort();
  emit('heartLost');
  return true;
}

export function finishRun(won: boolean) {
  if (run.climb) {
    if (won) winClimb();
  } else saveRunBest(won);
  if (won) achieve('winner');
  game.state = 'over';
  dropRun();
  if (!won) emit('sound', 'doom');
  boss.items = [];
  game.score = Math.round(game.score * difficulty().run.score);
  emit('runFinished', { won, record: saveRecord() });
}
