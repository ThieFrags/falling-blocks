/** часы песни без звука */
// Запасные часы, если звука в браузере нет. Темп меняется только на границе такта, как и в самой песне.
import { BEATS } from '../../../domain/content/song';

export const COUNT_IN = BEATS; // такт отсчёта перед песней

const MINUTE_MS = 60000,
  EARLY_BEATS = 0.05; // на столько раньше границы такта уже меняем темп

export function createSilentClock() {
  // с какого момента и места отсчитывать; прошлая точка нужна для нажатий, оценённых задним числом
  let now = { ms: 0, beat: 0, bpm: 0 };
  let before = now;
  let tempo = 0;

  const place = (at: typeof now, ms: number) => at.beat + ((ms - at.ms) * at.bpm) / MINUTE_MS;

  return {
    start(bar: number, bpm: number) {
      tempo = bpm;
      now = before = { ms: performance.now(), beat: bar * BEATS - COUNT_IN, bpm };
    },
    setTempo(bpm: number) {
      tempo = bpm;
    },
    position(ms: number) {
      if (tempo !== now.bpm) {
        const beat = Math.ceil(place(now, performance.now()) / BEATS) * BEATS;
        if (place(now, performance.now()) >= beat - EARLY_BEATS) {
          before = now;
          now = { ms: now.ms + ((beat - now.beat) * MINUTE_MS) / now.bpm, beat, bpm: tempo };
        }
      }
      return place(ms < now.ms ? before : now, ms);
    },
    beatMs: () => MINUTE_MS / now.bpm,
  };
}
