/** что слышно прямо сейчас */
// Переводит время страницы (performance.now) во время звука. Браузер сообщает его с дрожанием,
// поэтому берём середину последних замеров и подводим часы понемногу, без скачков.
import { audio } from '../core/state';

const SAMPLES = 60;
const STEP = 0.0003; // за замер часы сдвигаются не больше чем на 0,3 мс
const JUMP = 0.06; // другое устройство или пробуждение: подводить понемногу слишком долго

let samples: number[] = [];
let offset: number | null = null;

// разница между часами звука и часами страницы прямо сейчас, в секундах
function measure(ctx: AudioContext) {
  const delay = ctx.outputLatency || ctx.baseLatency || 0;
  const stamp = ctx.getOutputTimestamp?.();
  if (!stamp?.contextTime || !stamp.performanceTime) return ctx.currentTime - delay - performance.now() / 1000;
  const played = stamp.contextTime - stamp.performanceTime / 1000;
  // Firefox отдаёт здесь время, которое ещё только считается, а не то, что уже слышно: задержку вычитаем сами
  const isAhead = ctx.currentTime - performance.now() / 1000 - played < delay / 2;
  return isAhead ? played - delay : played;
}

// вызывать каждый кадр, пока идёт песня
export function sampleClock() {
  const ctx = audio.ctx as AudioContext | null;
  if (!ctx || ctx.state !== 'running') return;
  samples.push(measure(ctx));
  const isFresh = samples.length < SAMPLES;
  if (samples.length > SAMPLES) samples.shift();
  const middle = [...samples].sort((a, b) => a - b)[samples.length >> 1];
  // первую секунду идёт отсчёт: подводим часы сразу, потом только понемногу
  if (offset === null || isFresh || Math.abs(middle - offset) > JUMP) offset = middle;
  else offset += Math.max(-STEP, Math.min(STEP, middle - offset));
}

// контекст останавливали: прежние замеры больше не годятся
export function resetClock() {
  samples = [];
  offset = null;
}

// время звука, которое слышно в момент ms; null, пока звук не пошёл
export const heardAt = (ms: number) => (offset === null ? null : offset + ms / 1000);
