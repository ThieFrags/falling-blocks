// Ограничитель: громкое приглушает и не ломает форму волны, тихое не трогает.
import { expect, test } from 'vitest';
import { CEILING, createLimiter } from '../src/infrastructure/audio/output/limiter';

const RATE = 44_100,
  CHUNK = 128, // столько отсчётов браузер отдаёт за раз
  DELAY = Math.round(0.0015 * RATE);

const sine = (hz: number, volume: number, seconds: number) =>
  Float32Array.from({ length: RATE * seconds }, (_, i) => volume * Math.sin((2 * Math.PI * hz * i) / RATE));

function limited(input: Float32Array) {
  const limit = createLimiter(RATE),
    output = new Float32Array(input.length);
  for (let i = 0; i < input.length; i += CHUNK)
    limit(input.subarray(i, i + CHUNK), output.subarray(i, i + CHUNK));
  return output;
}

const peak = (samples: Float32Array) => samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);

// какую долю сигнала на этой частоте нельзя объяснить ею самой: это и есть хрип
function dirt(samples: Float32Array, hz: number) {
  let sin = 0,
    cos = 0,
    total = 0;
  samples.forEach((v, i) => {
    const phase = (2 * Math.PI * hz * i) / RATE;
    sin += v * Math.sin(phase);
    cos += v * Math.cos(phase);
    total += v * v;
  });
  return 1 - (2 * (sin * sin + cos * cos)) / samples.length / total;
}

test('тихий звук проходит без изменений, только чуть позже', () => {
  const input = sine(440, 0.9, 0.2),
    output = limited(input);
  for (let i = DELAY; i < input.length; i++) expect(output[i]).toBeCloseTo(input[i - DELAY], 5);
});

test('резкий громкий звук не выходит за предел ни на одном отсчёте', () => {
  const input = sine(130, 3, 0.5).map((v, i) => (i < 1000 ? 0 : v + (i % 97 === 0 ? 2 : 0)));
  expect(peak(input)).toBeGreaterThan(4);
  expect(peak(limited(input))).toBeLessThanOrEqual(CEILING + 1e-6);
});

test('громкий бас остаётся басом, а срез верхушек его портит', () => {
  const input = sine(100, 2.5, 1),
    settled = (samples: Float32Array) => samples.slice(RATE / 2); // целое число волн
  expect(dirt(settled(input.map(v => Math.max(-1, Math.min(1, v)))), 100)).toBeGreaterThan(0.03);
  expect(dirt(settled(limited(input)), 100)).toBeLessThan(0.001);
});

test('после взрыва громкость возвращается', () => {
  const input = sine(200, 0.5, 2).map((v, i) => (i < RATE / 10 ? v * 8 : v));
  expect(peak(limited(input).slice(RATE * 1.5))).toBeGreaterThan(0.495);
});
