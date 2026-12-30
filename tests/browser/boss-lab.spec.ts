/** Стенд боссов: каждая фаза и анимация рисуется без ошибок, бой слушается клавиш. */
import { type Page, expect, test } from '@playwright/test';

const BOSSES = ['singularity', 'magnitude', 'twins', 'eater', 'keeper', 'architect'];

// ошибки страницы собираем сами: сломанная картинка иначе видна только в консоли
async function openLab(page: Page, address: string) {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/bosses.html#' + address);
  await expect(page.locator('#arena')).toBeVisible();
  return errors;
}
const frames = (page: Page, count: number) =>
  page.evaluate(async n => {
    for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
  }, count);
// у холста есть хоть что-то поверх пустоты
const isPainted = (page: Page) =>
  page.locator('#arena').evaluate(canvas => {
    const { width, height } = canvas as HTMLCanvasElement;
    const { data } = (canvas as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, width, height);
    return new Set(data).size > 8;
  });

for (const boss of BOSSES) {
  test(`${boss}: все фазы и анимации рисуются`, async ({ page }) => {
    const errors = await openLab(page, `${boss}/look`);
    const phases = page.locator('#phases button');
    for (let i = 0; i < (await phases.count()); i++) {
      await phases.nth(i).click();
      await expect(phases.nth(i)).toHaveAttribute('aria-pressed', 'true');
      const moves = page.locator('#moves button');
      for (let m = 0; m < (await moves.count()); m++) {
        await moves.nth(m).click();
        await frames(page, 6);
      }
      expect(await isPainted(page)).toBe(true);
    }
    expect(errors).toEqual([]);
  });

  test(`${boss}: ситуации, приёмы и бой с клавиатуры`, async ({ page }) => {
    const errors = await openLab(page, `${boss}/mechanics`);
    const scenes = page.locator('#scenes button');
    for (let i = 0; i < (await scenes.count()); i++) {
      await scenes.nth(i).click();
      await frames(page, 4);
      await page.keyboard.press('Space');
      await frames(page, 30);
    }
    await page.getByRole('tab', { name: 'Бой' }).click();
    await page.getByText('Бессмертие').click();
    const tricks = page.locator('#tricks button');
    for (let i = 0; i < (await tricks.count()); i++) {
      await tricks.nth(i).click();
      await frames(page, 20);
    }
    const moves = () => page.evaluate(() => (window as any).__bossLab.battle.moves as number);
    const before = await moves();
    // приёмы могли закрыть вход: у Сингулярности тогда ждём поворота 4 секунды
    await expect
      .poll(
        async () => {
          for (const key of ['ArrowLeft', 'KeyX', 'ArrowUp', 'Space']) await page.keyboard.press(key);
          return moves();
        },
        { timeout: 20_000 },
      )
      .toBeGreaterThan(before + 2);
    expect(errors).toEqual([]);
  });
}

test('замечание помнит босса и фазу и переживает перезагрузку', async ({ page }) => {
  await openLab(page, 'twins/look');
  await page.getByPlaceholder('Что поправить').fill('глаз велик');
  await page.keyboard.press('Enter');
  await page.reload();
  await expect(page.locator('.boss-remarks li')).toContainText('Близнецы');
  await expect(page.locator('.boss-remarks li')).toContainText('глаз велик');
});
