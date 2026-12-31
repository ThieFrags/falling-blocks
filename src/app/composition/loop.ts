/** игровой цикл */
import type { GameState } from '../../domain/types';
import { FALL_PAUSE, FALL_PAUSE_UNDER_EFFECT } from '../../domain/config/shared/piece-speed';
import { BOSS_ITEMS } from '../../domain/config/modes/boss-items';
import {
  FULL_CRAFT_FALL_PAUSE_MS,
  QUIZ_STREAK,
  SKIP_PENALTY,
} from '../../domain/config/modes/quiz-questions';
import { HASTE_CURSE_SHARE } from '../../domain/config/modes/rogue-rooms';
import { UPGRADES_POWER } from '../../domain/config/modes/rogue-upgrades';
import { game, quiz, run } from '../../domain/state/state';
import { hasCurse, isBossFight } from '../../domain/rules/boss';
import { fallInterval } from '../../domain/rules/difficulty';
import { isFrozen } from '../../domain/rules/frozen';
import { floorCurse, hasCat, perk } from '../../domain/rules/perks';
import { isRhythm } from '../../domain/rules/rhythm';
import { fallStep } from '../../domain/engine/landing';
import { tickLanding } from '../../domain/engine/lock';
import { tickBoss } from '../../domain/mechanics/bosses/boss';
import { tickCat } from '../../domain/mechanics/field/cat';
import { tickPranks } from '../../domain/mechanics/field/pranks';
import { rhythmTick } from '../../domain/mechanics/rhythm';
import { tickRun } from '../../domain/mechanics/run/run';
import { drawGame } from '../canvas/field/board';
import { fx } from '../canvas/field/fx';
import { drawThrows } from '../canvas/field/throws';
import { tickBlasts } from '../effects/blasts';
import { tickGlow } from '../effects/glow/glow';
import { tickParticles } from '../effects/particles';
import { tickShows } from '../effects/stage';
import { notifyUi } from '../ui/hooks/use-game-state';
import { tickPainters } from '../ui/hooks/use-paint';
import { autoShift } from '../input/autoshift';
import { tickLegends } from './legends';

const MAX_FRAME_MS = 100; // вкладка подвисла: игра не перескакивает больше, чем на столько

export let lastFrame = 0;

export function loop(time: number) {
  const dt = Math.min(time - lastFrame, MAX_FRAME_MS),
    running = game.state === 'play' || game.state === 'quiz';
  lastFrame = time;
  if (running) quiz.slowLeft = Math.max(0, quiz.slowLeft - dt);
  if (game.state === 'play' && !isFrozen()) quiz.hasteLeft = Math.max(0, quiz.hasteLeft - dt); // на вопросе и под знаком «STOP» ускорение ждёт
  tickShows();
  if (isRhythm()) rhythmTick(dt);
  if (!isFrozen()) {
    if (game.state === 'play') autoShift(dt);
    if (running && !isRhythm()) gravityTick(dt);
    if (game.state === 'play' && !isRhythm()) tickPranks(dt);
    if (isBossFight() && game.state === 'play') tickBoss(dt);
    if (hasCat() && game.state === 'play') tickCat(dt);
    if (run.active && game.state === 'play') tickRun(dt);
  }
  tickLegends(dt);
  if (fx.particles.length && game.state !== 'pause') tickParticles(dt);
  if (fx.blasts.length && game.state !== 'pause') tickBlasts(dt);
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
    (quiz.slowLeft ? QUIZ_STREAK.slowdownFallPause : 1) *
    (fx.shows.length ? FALL_PAUSE_UNDER_EFFECT : 1) * // за анимацией хуже видно, поэтому чуть медленнее
    (hasCurse('mic') ? BOSS_ITEMS.mic.fallPause : 1) *
    (1 + UPGRADES_POWER.feather.fallPauseShare * perk('feather')) *
    (floorCurse('haste') ? 1 - HASTE_CURSE_SHARE : 1);
  // пока решаем: не быстрее 1-го уровня
  if (game.state !== 'quiz') return quiz.hasteLeft ? normal / SKIP_PENALTY.haste : normal;
  return Math.max(normal, quiz.craft?.mode === 'full' ? FULL_CRAFT_FALL_PAUSE_MS : FALL_PAUSE.firstLevelMs);
}
