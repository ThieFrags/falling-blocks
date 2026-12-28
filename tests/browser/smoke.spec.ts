// Каждый пак запускается и играется в настоящем времени без ошибок в консоли.
import { expect, test } from '@playwright/test';
import { PACKS } from '../../src/domain/content/packs';

const KEYS = ['ArrowLeft', 'ArrowUp', 'Space', 'KeyC', 'ArrowRight', 'Digit2', 'KeyZ', 'Space'];

for (const pack of Object.keys(PACKS))
  test(`пак ${pack} запускается и играется`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.stack ?? e.message));
    await page.addInitScript(() => localStorage.setItem('blocks-guide', '1')); // без обучения при первом заходе
    await page.goto('/');
    await page.click(`[data-pack=${pack}]`);
    await page.click('#play');
    // у битвы и «Подъёма» перед игрой свой экран
    for (const start of ['#bossPlay', '#climbPlay']) if (await page.isVisible(start)) await page.click(start);
    await page.waitForTimeout(400);
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press(KEYS[i % KEYS.length]);
      if (i % 10 === 0) await page.waitForTimeout(150);
    }
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'game');
    expect(errors).toEqual([]);
  });
