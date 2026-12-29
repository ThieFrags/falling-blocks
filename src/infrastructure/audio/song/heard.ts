/** что слышно прямо сейчас */
// Переводит время страницы (performance.now) во время звука. Браузер сообщает его с дрожанием,
// поэтому берём середину последних замеров и подводим часы понемногу, без скачков.
import { audio } from '../state';

const SAMPLES = 60;
const STEP = 0.0003; // за замер часы сдвигаются не больше чем на 0,3 мс
const JUMP = 0.06; // другое устройство или пробуждение: подводить понемногу слишком долго

let samples: number[] = [];
let offset: number | null = null;

// Firefox на Linux изредка навсегда вешает страницу внутри outputLatency и getOutputTimestamp: примерно раз
// на 10 тысяч вызовов. Поэтому каждый кадр их не зовём: задержку помним, а отметку берём, только если она полезна
const DELAY_KEEP_MS = 5000;
const NO_DELAY_KEEP_MS = 500; // звук только пошёл, и задержка ещё не известна
const SAME_CLOCK = 0.002;

let delay = 0;
let askDelayAt = 0;
let uselessStampOf: AudioContext | null = null;

function outputDelay(ctx: AudioContext, now: number) {
  if (now >= askDelayAt) {
    delay = ctx.outputLatency || 0;
    askDelayAt = now + (delay ? DELAY_KEEP_MS : NO_DELAY_KEEP_MS);
  }
  return delay || ctx.baseLatency || 0;
}

// разница между часами звука и часами страницы прямо сейчас, в секундах
function measure(ctx: AudioContext) {
  const now = performance.now();
  const latency = outputDelay(ctx, now);
  const computed = ctx.currentTime - now / 1000; // время, которое ещё только считается, а не то, что уже слышно
  if (uselessStampOf === ctx) return computed - latency;
  const stamp = ctx.getOutputTimestamp?.();
  if (!stamp?.contextTime || !stamp.performanceTime) return computed - latency;
  const played = stamp.contextTime - stamp.performanceTime / 1000;
  // Firefox отдаёт здесь то же currentTime: дальше обходимся без отметки
  if (latency > SAME_CLOCK * 2 && Math.abs(computed - played) < SAME_CLOCK) uselessStampOf = ctx;
  return computed - played < latency / 2 ? played - latency : played;
}

// вызывать каждый кадр, пока идёт песня
export function sampleClock() {
  const ctx = audio.ctx;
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
  askDelayAt = 0;
}

// время звука, которое слышно в момент ms; null, пока звук не пошёл
export const heardAt = (ms: number) => (offset === null ? null : offset + ms / 1000);
