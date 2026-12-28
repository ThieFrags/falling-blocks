/** настройка задержки на слух */
// Играем щелчки и слушаем, насколько позже них игрок жмёт. Середина этих опозданий и есть задержка:
// в неё входят и наушники, и клавиатура, и сам игрок.
import { audio, settings } from '../core/state';
import { heardAt, resetClock, sampleClock } from './heard';
import { initAudio, tone } from './synth';

export const LISTEN = 4, // первые щелчки только слушаем: поймать ритм
  CLICKS = 16; // на эти жмём
const LEAD = 1.5, // секунд тишины после кнопки «Начать»
  GAP = 0.5, // секунд между щелчками
  ENOUGH = 8; // меньше попаданий: результату верить нельзя

export interface Calibration {
  // нажатие в момент ms (event.timeStamp); false, если жать ещё рано
  tap(ms: number): boolean;
  cancel(): void;
}

// Задержка по опозданиям в мс. Отдельно от звука, чтобы проверить тестом.
export function delayOf(late: number[]) {
  if (late.length < ENOUGH) return null;
  const sorted = [...late].sort((a, b) => a - b);
  const middle = sorted[sorted.length >> 1];
  // нажатия вразнобой: это не задержка, а потерянный ритм
  const spread = sorted.map(v => Math.abs(v - middle)).sort((a, b) => a - b)[sorted.length >> 1];
  if (spread > 60) return null;
  return Math.max(-100, Math.min(250, Math.round(middle / 10) * 10));
}

// onListen: сколько щелчков осталось просто слушать, 0 значит «жми»; onDone: задержка в мс или null, если не получилось
export function startCalibration(onListen: (left: number) => void, onDone: (delay: number | null) => void): Calibration | null {
  initAudio();
  const ctx = audio.ctx as AudioContext | null;
  if (!ctx) return null;
  resetClock();
  // щелчки слышно, даже если звуки выключены
  const out = ctx.createGain();
  out.gain.value = Math.max(0.4, settings.musicVolume);
  out.connect(ctx.destination);

  const first = ctx.currentTime + LEAD;
  for (let n = 0; n < LISTEN + CLICKS; n++) tone(first + n * GAP, n % 4 ? 1100 : 1600, 'triangle', 0.9, 0.05, 0, out);

  const late: number[] = [];
  let shown = LISTEN + 1;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    out.disconnect();
  };
  const tick = () => {
    sampleClock();
    const place = ((heardAt(performance.now()) ?? 0) - first) / GAP;
    // «жми» показываем на полщелчка раньше, чтобы успеть к первому
    const left = place < 0 ? LISTEN : Math.max(0, Math.ceil(LISTEN - 0.5 - place));
    if (place >= 0 && left < shown) onListen((shown = left));
    if (place > LISTEN + CLICKS) {
      stop();
      onDone(delayOf(late));
    } else frame = requestAnimationFrame(tick);
  };
  tick();

  return {
    tap(ms) {
      const heard = heardAt(ms);
      if (heard === null) return false;
      const place = (heard - first) / GAP;
      const nearest = Math.round(place);
      if (nearest < LISTEN || nearest >= LISTEN + CLICKS) return false;
      late.push((place - nearest) * GAP * 1000);
      return true;
    },
    cancel: stop,
  };
}
