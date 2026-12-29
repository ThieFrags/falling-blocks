/** настройка задержки на слух */
// Играем щелчки и слушаем, насколько позже них игрок жмёт. Середина этих опозданий и есть задержка:
// в неё входят и наушники, и клавиатура, и сам игрок.
import { AUDIO_DELAY_MS } from '../../../domain/config/shared/player-settings';
import { CALIBRATION } from '../../../domain/config/modes/rhythm-calibration';
import { settings } from '../../../domain/state/state';
import { heardAt, resetClock, sampleClock } from './heard';
import { audio } from '../state';
import { initAudio, tone } from '../synth';

const { listenClicks, tapClicks, silenceSeconds, clickGapSeconds, minTaps, maxSpreadMs } = CALIBRATION;

interface Calibration {
  // нажатие в момент ms (event.timeStamp); false, если жать ещё рано
  tap(ms: number): boolean;
  cancel(): void;
}

// Задержка по опозданиям в мс. Отдельно от звука, чтобы проверить тестом.
export function delayOf(late: number[]) {
  if (late.length < minTaps) return null;
  const sorted = [...late].sort((a, b) => a - b);
  const middle = sorted[sorted.length >> 1];
  // нажатия вразнобой: это не задержка, а потерянный ритм
  const spread = sorted.map(v => Math.abs(v - middle)).sort((a, b) => a - b)[sorted.length >> 1];
  if (spread > maxSpreadMs) return null;
  const { min, max, step } = AUDIO_DELAY_MS;
  return Math.max(min, Math.min(max, Math.round(middle / step) * step));
}

// onListen: сколько щелчков осталось просто слушать, 0 значит «жми»; onDone: задержка в мс или null, если не получилось
export function startCalibration(
  onListen: (left: number) => void,
  onDone: (delay: number | null) => void,
): Calibration | null {
  initAudio();
  const ctx = audio.ctx;
  if (!ctx) return null;
  resetClock();
  // щелчки слышно, даже если звуки выключены
  const out = ctx.createGain();
  out.gain.value = Math.max(0.4, settings.musicVolume);
  out.connect(ctx.destination);

  const first = ctx.currentTime + silenceSeconds;
  for (let n = 0; n < listenClicks + tapClicks; n++)
    tone(first + n * clickGapSeconds, n % 4 ? 1100 : 1600, 'triangle', 0.9, 0.05, 0, out);

  const late: number[] = [];
  let shown = listenClicks + 1;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    out.disconnect();
  };
  const tick = () => {
    sampleClock();
    const place = ((heardAt(performance.now()) ?? 0) - first) / clickGapSeconds;
    // «жми» показываем на полщелчка раньше, чтобы успеть к первому
    const left = place < 0 ? listenClicks : Math.max(0, Math.ceil(listenClicks - 0.5 - place));
    if (place >= 0 && left < shown) onListen((shown = left));
    if (place > listenClicks + tapClicks) {
      stop();
      onDone(delayOf(late));
    } else frame = requestAnimationFrame(tick);
  };
  tick();

  return {
    tap(ms: number) {
      const heard = heardAt(ms);
      if (heard === null) return false;
      const place = (heard - first) / clickGapSeconds;
      const nearest = Math.round(place);
      if (nearest < listenClicks || nearest >= listenClicks + tapClicks) return false;
      late.push((place - nearest) * clickGapSeconds * 1000);
      return true;
    },
    cancel: stop,
  };
}
