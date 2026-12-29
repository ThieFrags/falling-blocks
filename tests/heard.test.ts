// Часы песни: в Firefox частые запросы задержки вешают страницу, поэтому их должно быть мало.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { heardAt, resetClock, sampleClock } from '../src/infrastructure/audio/song/heard';
import { audio } from '../src/infrastructure/audio/state';

const DELAY = 0.04,
  START = 7; // звук запустили на 7-й секунде страницы

let asked = { delay: 0, stamp: 0 };

// contextTime отметки: у Firefox это currentTime, у Chromium то, что уже слышно
function fakeContext(isFirefox: boolean) {
  const time = () => performance.now() / 1000 - START;
  return {
    state: 'running',
    baseLatency: 0.01,
    get currentTime() {
      return time();
    },
    get outputLatency() {
      asked.delay++;
      return DELAY;
    },
    getOutputTimestamp() {
      asked.stamp++;
      return { contextTime: time() - (isFirefox ? 0 : DELAY), performanceTime: performance.now() };
    },
  } as unknown as AudioContext;
}

function play(seconds: number) {
  for (let frame = 0; frame < seconds * 60; frame++) {
    vi.advanceTimersByTime(1000 / 60);
    sampleClock();
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: 0, toFake: ['performance', 'Date'] });
  vi.advanceTimersByTime(20000);
  asked = { delay: 0, stamp: 0 };
  resetClock();
});
afterEach(() => {
  audio.ctx = null;
  vi.useRealTimers();
});

for (const isFirefox of [true, false])
  test(`${isFirefox ? 'Firefox' : 'Chromium'}: слышно то, что вышло из колонок`, () => {
    audio.ctx = fakeContext(isFirefox);
    play(3);
    const now = performance.now();
    expect(heardAt(now)).toBeCloseTo(now / 1000 - START - DELAY, 4);
  });

test('Firefox: за минуту песни задержку спрашиваем считаные разы', () => {
  audio.ctx = fakeContext(true);
  play(60);
  expect(asked.delay).toBeLessThanOrEqual(13);
  expect(asked.stamp).toBe(1);
});
