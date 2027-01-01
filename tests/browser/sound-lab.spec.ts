// Звуковой стенд /sound.html: играет кодом игры, помнит место и замечания.
import { type Page, expect, test } from '@playwright/test';

async function openLab(page: Page, hash = '') {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript(() => {
    // сколько источников звука запущено и что положили в буфер обмена
    const counts = { starts: 0, copied: '' };
    Object.assign(window, { __counts: counts });
    for (const node of [OscillatorNode, AudioBufferSourceNode]) {
      const { start } = node.prototype;
      node.prototype.start = function (...args: [number?]) {
        counts.starts++;
        start.apply(this, args);
      };
    }
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => void (counts.copied = text) },
    });
  });
  await page.goto('/sound.html' + hash);
  await expect(page.locator('#place')).toBeVisible();
  return errors;
}

const counts = (page: Page) =>
  page.evaluate(() => (window as unknown as { __counts: { starts: number; copied: string } }).__counts);

// какая шестнадцатая мелодии слышна
const stepOf = (page: Page) =>
  page.evaluate(async () => {
    const { melody } = (await import(
      /* @vite-ignore */ '/lab/melody.ts' as string
    )) as typeof import('../../lab/melody');
    return melody.step;
  });

// такты, которые прозвучали за ms, по порядку
async function heardBars(page: Page, ms: number) {
  return page.evaluate(async time => {
    const { melody } = (await import(
      /* @vite-ignore */ '/lab/melody.ts' as string
    )) as typeof import('../../lab/melody');
    const bars: number[] = [];
    const end = performance.now() + time;
    while (performance.now() < end) {
      const bar = Math.floor(melody.step / 16) + 1;
      if (bars.at(-1) !== bar) bars.push(bar);
      await new Promise(done => setTimeout(done, 20));
    }
    return bars;
  }, ms);
}

const setLevel = (page: Page, level: number) => page.locator('#level').fill(String(level));

test('мелодия играет, место движется, перемотка и стрелки ставят на такт', async ({ page }) => {
  const errors = await openLab(page, '#circus');
  const place = page.locator('#place');
  await expect(place).toHaveText('такт 1, доля 1');
  await page.click('#play');
  await expect(place).toHaveText(/такт 1, доля [2-4]/); // одна доля короче полсекунды: её можно не застать
  await expect.poll(async () => (await counts(page)).starts).toBeGreaterThan(5);
  await expect(page.locator('#peak')).toContainText('дБ');
  await page.keyboard.press('Space');
  await expect(page.locator('#play')).toHaveText('Играть');

  await page.getByRole('button', { name: 'Такт 5, доля 3' }).click();
  await expect(place).toHaveText('такт 5, доля 3');
  await page.keyboard.press('ArrowRight');
  await expect(place).toHaveText('такт 6, доля 1');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(place).toHaveText('такт 4, доля 1');
  // на паузе тишина, после паузы продолжаем отсюда же
  const { starts } = await counts(page);
  await page.waitForTimeout(300);
  expect((await counts(page)).starts).toBe(starts);
  await page.keyboard.press('Space');
  await expect(place).toHaveText(/такт 4, доля [2-4]/);
  expect(errors).toEqual([]);
});

test('повтор: отрезок и стык конца с началом', async ({ page }) => {
  await openLab(page, '#circus');
  await setLevel(page, 30); // предел темпа: такт длится 1,3 секунды
  await page.click('#play');
  await page.getByRole('button', { name: 'Тишина между повторами' }).click();
  await page.getByRole('button', { name: 'Такт 3, доля 1' }).click();
  await page.getByRole('button', { name: 'Этот такт' }).click();
  expect(await heardBars(page, 3000)).toEqual([3]);
  await page.locator('#loop select').last().selectOption({ label: '4' });
  expect((await heardBars(page, 6000)).slice(0, 4)).toEqual([3, 4, 3, 4]);

  await page.getByRole('button', { name: 'Стык' }).click();
  expect((await heardBars(page, 7000)).slice(0, 5)).toEqual([7, 8, 1, 2, 7]);
  // пластинка: те же такты с конца
  await page.click('#curse-vinyl');
  expect((await heardBars(page, 5500)).slice(0, 4)).toEqual([2, 1, 8, 7]);
});

test('ярость ускоряет музыку Баобабыча, у Гада темп меняют уровень и микрофон', async ({ page }) => {
  await openLab(page, '#circus');
  await page.click('#play');
  const tempo = page.locator('#tempo');
  await expect(tempo).toHaveText('138 уд/мин, сейчас 138');
  await page.click('#rage');
  await expect(page.locator('#rage')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#curse-mic');
  await expect(tempo).toHaveText('138 уд/мин, сейчас 179');
  await page.click('#curse-mic');
  await expect(tempo).toHaveText('138 уд/мин, сейчас 138');
  await setLevel(page, 4);
  await expect(tempo).toHaveText('138 уд/мин, сейчас 150');
  await setLevel(page, 1);
  await page.click('[data-track=tribe]');
  await expect(tempo).toHaveText('116 уд/мин, сейчас 116');
  await page.click('#rage');
  await expect(tempo).toHaveText('116 уд/мин, сейчас 128');
  await page.click('#curse-ink');
  const filter = () =>
    page.evaluate(async () => {
      const { audio } = (await import(
        /* @vite-ignore */ '/src/infrastructure/audio/state.ts' as string
      )) as typeof import('../../src/infrastructure/audio/state');
      return Math.round(audio.filter.frequency.value);
    });
  await expect.poll(filter).toBe(420);
  // у мелодии темы вопросов помех не бывает, и прежние к ней не переходят
  await page.click('[data-track=sea]');
  await expect(page.locator('#rage')).toHaveCount(0);
  await expect.poll(filter).toBe(20000);
});

test('замечание помнит место, переживает перезагрузку и попадает в скопированный текст', async ({ page }) => {
  await openLab(page, '#circus');
  await page.click('#rage');
  await page.click('#curse-lamp');
  await page.getByRole('button', { name: 'Такт 5, доля 3' }).click();
  await page.click('#mark');
  await page.keyboard.type('слишком резко, режет слух'); // пробел в поле не запускает музыку
  await expect(page.locator('#play')).toHaveText('Играть');
  await page.click('#noteAdd');
  await page.click('[data-sound=boom]');
  await page.click('label:has(#about-sound)');
  await page.fill('#noteText', 'громко');
  await page.keyboard.press('Enter');

  await page.reload();
  await expect(page.locator('#noteList li')).toHaveCount(2);
  await page.click('#copy');
  expect((await counts(page)).copied.split('\n')).toEqual([
    'circus (Гад из табакерки), такт 5, доля 3, уровень 1, ярость, фонарь: слишком резко, режет слух',
    'boom (Большой взрыв), сам по себе: громко',
  ]);
  await page.getByRole('button', { name: 'Удалить замечание' }).first().click();
  await expect(page.locator('#noteList li')).toHaveCount(1);
  await expect(page.locator('#noteList')).toContainText('громко');
});

test('переключатель варианта меняет звук и не сбрасывает место', async ({ page }) => {
  await page.route('**/lab/variants.ts*', route =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.__variant = { steps: [], sounds: 0 };
        export const VARIANTS = {
          tracks: { circus: [138, (t, i) => window.__variant.steps.push(i)] },
          sounds: { thud: () => window.__variant.sounds++ },
        };`,
    }),
  );
  await openLab(page, '#circus');
  const variant = () =>
    page.evaluate(() => (window as unknown as { __variant: { steps: number[]; sounds: number } }).__variant);
  await page.getByRole('button', { name: 'Такт 4, доля 1' }).click();
  await page.click('#play');
  await expect(page.locator('#place')).toHaveText('такт 4, доля 2');
  await page.click('[data-sound=thud]');
  expect(await variant()).toEqual({ steps: [], sounds: 0 });

  const before = await stepOf(page);
  await page.click('label:has(#variant-variant)');
  await expect.poll(async () => (await variant()).steps.length).toBeGreaterThan(3);
  const { steps } = await variant();
  expect(steps[0]).toBeGreaterThanOrEqual(before);
  expect(steps[0]).toBeLessThan(before + 16);
  expect(steps).toEqual(steps.map((_, n) => steps[0] + n)); // ни одного пропуска
  await page.click('[data-sound=thud]');
  expect((await variant()).sounds).toBe(1);

  await page.click('label:has(#variant-now)');
  await page.waitForTimeout(200);
  const { length } = (await variant()).steps;
  await page.waitForTimeout(300);
  expect((await variant()).steps).toHaveLength(length);
  expect(await stepOf(page)).toBeGreaterThan(steps[0]);
});

test('без вариантов переключателя нет, на странице все мелодии и все звуки играют', async ({ page }) => {
  const errors = await openLab(page);
  await expect(page.locator('#variants')).toHaveCount(0);
  await page.click('#play');
  const peak = page.locator('#peak');
  for (const track of await page.locator('.lab-track').all()) {
    await track.click();
    await expect(peak).toHaveText(/\d дБ/, { timeout: 10_000 });
  }
  await page.click('#play');
  const sounds = await page.locator('[data-sound]').all();
  expect(sounds.length).toBeGreaterThan(70);
  for (const sound of sounds) {
    const { starts } = await counts(page);
    await sound.click();
    expect((await counts(page)).starts, (await sound.getAttribute('data-sound'))!).toBeGreaterThan(starts);
  }
  expect(errors).toEqual([]);
});

// доля держится меньше полусекунды, а toHaveText проверяет раз в секунду и может её пропустить: смотрим каждый кадр
const waitPlace = (page: Page, text: string) =>
  page.waitForFunction(want => document.getElementById('place')?.textContent === want, text, {
    timeout: 12_000,
  });

test('песня «Ритмики»: старт с части, слои, пауза и возобновление', async ({ page }) => {
  await openLab(page, '#rhythm');
  const place = page.locator('#place');
  await page.getByRole('button', { name: 'Такт 9, Галоп' }).click();
  await page.click('label:has(#combo-32)');
  await setLevel(page, 12); // предел темпа, 140
  await page.click('#play');
  await expect(place).toHaveText('отсчёт к такту 9');
  await waitPlace(page, 'такт 10, доля 2');
  await page.keyboard.press('Space');
  await expect(place).toHaveText('такт 10, доля 1'); // после паузы такт начнётся заново
  await page.keyboard.press('Space');
  await expect(place).toHaveText('отсчёт к такту 10');
  await waitPlace(page, 'такт 10, доля 2');
});

test('всё разом на полной громкости не перегружает колонки', async ({ page }) => {
  await page.addInitScript(() => {
    const names: string[] = [];
    Object.assign(window, { __worklets: names });
    window.AudioWorkletNode = class extends AudioWorkletNode {
      constructor(ctx: BaseAudioContext, name: string, options?: AudioWorkletNodeOptions) {
        super(ctx, name, options);
        names.push(name);
      }
    };
  });
  await openLab(page, '#tribe');
  // настоящий звук игры тоже идёт через ограничитель
  await page.click('#play');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __worklets: string[] }).__worklets))
    .toEqual(['limiter']);
  await page.click('#play');

  const loud = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { record, peakOf } = (await load('/lab/record.ts')) as typeof import('../../lab/record');
    const { gameSpeaker } = (await load(
      '/src/infrastructure/audio/speaker.ts',
    )) as typeof import('../../src/infrastructure/audio/speaker');
    const { tribe } = (await load(
      '/src/infrastructure/audio/music/boss-tracks.ts',
    )) as typeof import('../../src/infrastructure/audio/music/boss-tracks');
    const { LEGEND_SOUNDS } = (await load(
      '/src/infrastructure/audio/legends/legend-sounds.ts',
    )) as typeof import('../../src/infrastructure/audio/legends/legend-sounds');
    const { cuesOf, stepSeconds } = (await load(
      '/src/infrastructure/audio/legends/legend-player.ts',
    )) as typeof import('../../src/infrastructure/audio/legends/legend-player');

    const STEPS = 16;
    const scenes: Record<string, () => void> = {
      explosion() {
        for (let i = 0; i < STEPS; i++) tribe(0.01 + i * 0.13, i, 0.13, true);
        gameSpeaker.play('thud');
        gameSpeaker.play('boom');
        gameSpeaker.play('laserHit');
        gameSpeaker.blast(4);
      },
    };
    // последняя фаза каждого босса: музыка на пределе и все его звуки в один момент
    for (const [key, sound] of Object.entries(LEGEND_SOUNDS))
      scenes[key] = () => {
        const phase = sound.bpm.length - 1,
          dur = stepSeconds(sound, phase);
        for (let i = 0; i < STEPS; i++) sound.step({ t: 0.05 + i * dur, i, dur, phase, tension: 1 });
        for (const cue of Object.values(cuesOf(sound))) cue.play(0.05, 1);
      };
    const peaks: [string, number, number][] = [];
    for (const [name, play] of Object.entries(scenes))
      peaks.push([
        name,
        peakOf(await record({ seconds: 3, volume: 1 }, play)),
        peakOf(await record({ seconds: 3, volume: 1, limited: true }, play)),
      ]);
    return peaks;
  });
  expect(loud).toHaveLength(7);
  for (const [name, before, after] of loud) {
    expect(before, name).toBeGreaterThan(1); // без ограничителя здесь хрип
    expect(after, name).toBeLessThan(0.96);
    expect(after, name).toBeGreaterThan(0.5);
  }
});
