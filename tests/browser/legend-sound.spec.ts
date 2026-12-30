/** Звук легендарных боссов: всё слышно, ничего не перегружено. Нравится ли он, решает только слух. */
import { expect, test } from '@playwright/test';

const BOSSES = ['singularity', 'magnitude', 'twins', 'eater', 'keeper', 'architect'];
const MAX_MUSIC_PEAK = 0.5, // −6 дБ: поверх музыки ещё звучат эффекты
  MAX_CUE_PEAK = 0.5,
  MIN_PEAK = 0.01; // тише этого не слышно

for (const boss of BOSSES)
  test(`${boss}: музыка фаз и звуки слышны и не хрипят`, async ({ page }) => {
    await page.goto(`/bosses.html#${boss}/look`);
    const { music, cues } = await page.evaluate(async key => {
      const { phasesOf, cueIds, renderMusic, renderCue, peakOf } = (await import(
        /* @vite-ignore */ '/lab/bosses/render-sound.ts' as string
      )) as typeof import('../../lab/bosses/render-sound');
      const phases = Array.from({ length: phasesOf(key) }, (_, i) => i);
      const music = await Promise.all(
        phases.flatMap(p => [0, 1].map(async tension => peakOf(await renderMusic(key, p, tension)))),
      );
      const cues = await Promise.all(
        cueIds(key).map(async id => [id, peakOf(await renderCue(key, id))] as const),
      );
      return { music, cues };
    }, boss);
    for (const peak of music) {
      expect(peak).toBeGreaterThan(MIN_PEAK);
      expect(peak).toBeLessThan(MAX_MUSIC_PEAK);
    }
    for (const [id, peak] of cues) {
      expect(peak, id).toBeGreaterThan(MIN_PEAK);
      expect(peak, id).toBeLessThan(MAX_CUE_PEAK);
    }
  });
