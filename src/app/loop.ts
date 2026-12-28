/** игровой цикл */
import { game, quiz, fx, run, boss } from '../core/state';
import { tickShows, isFrozen } from '../fx/shows';
import { drawGame } from '../render/board';
import { isRhythm, rhythmTick } from '../features/rhythm';
import { autoShift } from '../input/autoshift';
import { tickPranks } from '../features/pranks';
import { isBossFight, tickBoss, hasCurse } from '../features/boss';
import { tickRun } from '../features/run';
import { renderRunGoal } from '../ui/run-panel';
import { renderStreak } from '../ui/hud';
import { renderPrank } from '../ui/prank-badge';
import { tickBossUi, placeBoss } from '../ui/boss-panel';
import { drawThrows } from '../render/throws';
import { tickParticles } from '../fx/particles';
import { tickLanding, fallStep } from '../engine/landing';
import { fallInterval } from '../features/difficulty';
import { perk, floorCurse } from '../features/perks';

export let lastFrame = 0;

export function loop(time: number) {
  const dt = Math.min(time - lastFrame, 100),
    running = game.state === 'play' || game.state === 'quiz';
  lastFrame = time;
  if (running) quiz.slowLeft = Math.max(0, quiz.slowLeft - dt);
  tickShows();
  if (performance.now() < fx.rainbowUntil && game.state !== 'idle') drawGame();
  if (isRhythm()) rhythmTick(dt);
  if (!isFrozen()) {
    if (game.state === 'play') autoShift(dt);
    if (running && !isRhythm()) gravityTick(dt);
    if (game.state === 'play' && !isRhythm()) tickPranks(dt);
    if (isBossFight() && game.state === 'play') tickBoss(dt);
    if (run.active && game.state === 'play') tickRun(dt);
  }
  if (run.active) renderRunGoal();
  else renderStreak();
  renderPrank();
  tickBossUi(time);
  placeBoss();
  drawThrows(dt);
  if (
    game.state === 'play' &&
    (run.active ||
      game.piece.prank ||
      boss.items.length ||
      hasCurse('ink') ||
      hasCurse('lamp') ||
      hasCurse('hive'))
  )
    drawGame();
  if (fx.particles.length && game.state !== 'pause') {
    tickParticles(dt);
    drawGame();
  }
  requestAnimationFrame(loop);
}

// обычное падение по таймеру; в ритме фигура шагает под музыку, см. rhythmTick
export function gravityTick(dt: number) {
  if (tickLanding(dt)) {
    game.fallTime = 0;
    drawGame();
    return;
  }
  game.fallTime += dt;
  if (game.fallTime <= fallDelay()) return;
  game.fallTime = 0;
  fallStep();
  drawGame();
}

export function fallDelay() {
  const normal =
    fallInterval() *
    (quiz.slowLeft ? 2.5 : 1) *
    (fx.shows.length ? 1.5 : 1) * // за анимацией хуже видно, поэтому чуть медленнее
    (hasCurse('mic') ? 0.5 : 1) *
    (1 + 0.12 * perk('feather')) *
    (floorCurse('haste') ? 0.75 : 1);
  // пока решаем: не быстрее 1-го уровня
  return game.state === 'quiz' ? Math.max(normal, quiz.craft?.mode === 'full' ? 1500 : 800) : normal;
}
