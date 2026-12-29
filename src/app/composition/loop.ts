/** игровой цикл */
import type { GameState } from '../../domain/types';
import { game, quiz, run } from '../../domain/state/state';
import { hasCurse, isBossFight } from '../../domain/rules/boss';
import { fallInterval } from '../../domain/rules/difficulty';
import { isFrozen } from '../../domain/rules/frozen';
import { floorCurse, perk } from '../../domain/rules/perks';
import { isRhythm } from '../../domain/rules/rhythm';
import { fallStep } from '../../domain/engine/landing';
import { tickLanding } from '../../domain/engine/lock';
import { tickBoss } from '../../domain/mechanics/boss';
import { tickPranks } from '../../domain/mechanics/pranks';
import { rhythmTick } from '../../domain/mechanics/rhythm';
import { tickRun } from '../../domain/mechanics/run';
import { drawGame } from '../canvas/board';
import { fx } from '../canvas/fx';
import { drawThrows } from '../canvas/throws';
import { tickGlow } from '../effects/glow';
import { tickParticles } from '../effects/particles';
import { tickShows } from '../effects/stage';
import { notifyUi } from '../ui/hooks/use-game-state';
import { tickPainters } from '../ui/hooks/use-paint';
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
  if (!still || game.state !== drawnState) drawGame();
  drawnState = game.state;
  notifyUi(); // панели обновляются в том же кадре, что и поле
  tickPainters(time);
  tickGlow(dt);
  drawThrows(dt); // после панелей: предметы летят из рук босса, а его место уже новое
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
