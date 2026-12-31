// Каждый режим и тема запускаются и играются в настоящем времени без ошибок в консоли.
import { expect, test } from '@playwright/test';
import { LAUNCHES, launch } from './launch';

const KEYS = ['ArrowLeft', 'ArrowUp', 'Space', 'KeyC', 'ArrowRight', 'Digit2', 'KeyZ', 'Space'];

for (const pack of Object.keys(LAUNCHES))
  test(`${pack}: запускается и играется`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.stack ?? e.message));
    await page.addInitScript(() => {
      localStorage.setItem('blocks-guide', '1'); // без обучения при первом заходе
      localStorage.setItem('blocks-guide-modes', 'quiz,rhythm,boss,rogue,climb');
      for (const key of ['glow', 'crt']) localStorage.setItem('blocks-' + key, 'on'); // сами они выключены
    });
    await page.goto('/');
    await launch(page, pack);
    await page.waitForTimeout(400);
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press(KEYS[i % KEYS.length]);
      if (i % 10 === 0) await page.waitForTimeout(150);
    }
    await expect(page.locator('body')).toHaveAttribute('data-screen', 'game');
    expect(errors).toEqual([]);
  });
