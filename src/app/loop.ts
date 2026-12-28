/** игровой цикл */
import type { GameState } from '../types';
import { fx, game, quiz, rhythm, run } from '../core/state';
import { hasCurse, isBossFight } from '../rules/boss';
import { fallInterval } from '../rules/difficulty';
import { isFrozen } from '../rules/frozen';
import { floorCurse, perk } from '../rules/perks';
import { isRhythm } from '../rules/rhythm';
import { fallStep } from '../engine/landing';
import { tickLanding } from '../engine/lock';
import { tickBoss } from '../features/boss';
import { tickPranks } from '../features/pranks';
import { rhythmTick } from '../features/rhythm';
import { tickRun } from '../features/run';
import { beatMs } from '../audio/song-player';
import { drawGame } from '../render/board';
import { drawThrows } from '../render/throws';
import { tickParticles } from '../fx/particles';
import { tickShows } from '../fx/stage';
import { renderBeatBar } from '../ui/beat-bar';
import { tickBossUi } from '../ui/boss-frame';
import { placeBoss } from '../ui/boss-panel';
import { renderHud, renderStreak } from '../ui/hud';
import { renderPrank } from '../ui/prank-badge';
import { renderRunGoal } from '../ui/run-panel';
import { autoShift } from '../input/autoshift';

export let lastFrame = 0;

export function loop(time: number) {
  const dt = Math.min(time - lastFrame, 100),
    running = game.state === 'play' || game.state === 'quiz';
  lastFrame = time;
  if (running) quiz.slowLeft = Math.max(0, quiz.slowLeft - dt);
  tickShows();
  if (isRhythm()) rhythmTick(dt);
  if (!isFrozen()) {
    if (game.state === 'play') autoShift(dt);
    if (running && !isRhythm()) gravityTick(dt);
    if (game.state === 'play' && !isRhythm()) tickPranks(dt);
    if (isBossFight() && game.state === 'play') tickBoss(dt);
    if (run.active && game.state === 'play') tickRun(dt);
  }
  if (fx.particles.length && game.state !== 'pause') tickParticles(dt);
  drawFrame(time, dt);
  requestAnimationFrame(loop);
}

let drawnState: GameState = 'idle';

// Поле рисуем каждый кадр, логика об этом не просит. На паузе картинка замирает: хватает одного раза.
function drawFrame(time: number, dt: number) {
  const still = game.state === 'idle' || game.state === 'pause';
  if (!still || game.state !== drawnState) {
    drawGame();
    renderHud();
  }
  drawnState = game.state;
  if (isRhythm() && rhythm.pos !== null) renderBeatBar(rhythm.pos, beatMs());
  if (run.active) renderRunGoal();
  else renderStreak();
  renderPrank();
  tickBossUi(time);
  placeBoss();
  drawThrows(dt);
}

// обычное падение по таймеру; в ритме фигура шагает под музыку, см. rhythmTick
export function gravityTick(dt: number) {
  if (tickLanding(dt)) {
    game.fallTime = 0;
    return;
  }
  game.fallTime += dt;
  if (game.fallTime <= fallDelay()) return;
  game.fallTime = 0;
  fallStep();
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
