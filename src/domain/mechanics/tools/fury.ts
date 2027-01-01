/** ярость */
import { FURY } from '../../config/modes/rogue-fury';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { game, run } from '../../state/state';
import { isFrozen } from '../../rules/frozen';
import { hasRelic, perkPower } from '../../rules/perks';

// Ярость (только в забеге): копится от рядов и взрывов, а потом несколько фигур подряд взрываются при падении.
// Кончается, когда вышло время или взрывы: что не успел, сгорает.
export const furyLength = () => (hasRelic('berserk') ? FURY.relicDurationMs : FURY.durationMs);

export const furyBlasts = () => (hasRelic('berserk') ? FURY.relicBlasts : FURY.blasts);

export function resetFury() {
  run.fury = 0;
  run.furyLeft = 0;
  run.furyBlasts = 0;
}

export function gainFury(points: number) {
  if (!run.active || run.furyLeft > 0) return;
  const before = run.fury;
  run.fury = Math.min(
    FURY.full,
    run.fury + points * FURY.gain * (1 + perkPower('temper', UPGRADES_POWER.temper.furyShare)),
  );
  if (before < FURY.full && run.fury === FURY.full) emit('furyReady');
}

// шкала сразу полная, даже посреди ярости
export function fillFury() {
  resetFury();
  run.fury = FURY.full;
  emit('furyReady');
}

export function startFury() {
  if (game.state !== 'play' || isFrozen() || run.fury < FURY.full || run.furyLeft > 0) return;
  run.furyLeft = furyLength();
  run.furyBlasts = furyBlasts();
  emit('bonus', 'ЯРОСТЬ!');
  emit('furyStarted');
}

// фигура взорвалась; после последнего взрыва ярость кончается сразу
export function spendFury() {
  if (--run.furyBlasts <= 0) resetFury();
}

export function tickFury(dt: number) {
  if (run.furyLeft <= 0) return;
  run.furyLeft = Math.max(0, run.furyLeft - dt);
  if (!run.furyLeft) return resetFury();
  run.fury = (run.furyLeft / furyLength()) * FURY.full;
}
