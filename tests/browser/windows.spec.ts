// Окна и карточки поверх игры: открываются, закрываются и не мешают управлению.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ACHIEVEMENTS } from '../../src/domain/content/achievements';
import { PATCHES } from '../../src/domain/content/patches';

const TOTAL = Object.keys(ACHIEVEMENTS).length;

async function openGame(page: Page, saved: Record<string, string> = {}) {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && /React|Warning/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(
    values => {
      for (const [key, value] of Object.entries(values)) localStorage.setItem('blocks-' + key, value);
    },
    { guide: '1', ...saved },
  );
  await page.goto('/');
  await page.waitForFunction(() => window.__game);
  return errors;
}

test('патчноут: метка «новое» пропадает после открытия и не возвращается', async ({ page }) => {
  const errors = await openGame(page);
  const button = page.locator('#patchOpen');
  await expect(button).toContainText('Патч ' + PATCHES[0].version);
  await expect(button.locator('em')).toHaveText('новое');
  await button.click();
  await expect(page.locator('#patchNotes')).toBeVisible();
  await expect(page.locator('.patch')).toHaveCount(PATCHES.length);
  await expect(page.locator('.patch[open]')).toHaveCount(1); // раскрыт только свежий
  await page.locator('.patch summary').nth(1).click();
  await expect(page.locator('.patch[open]')).toHaveCount(2);
  await page.click('[aria-label="Закрыть патчноут"]');
  await expect(page.locator('#patchNotes')).toBeHidden();
  await expect(button.locator('em')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('blocks-patch-seen'))).toBe(PATCHES[0].version);
  // при новом открытии снова раскрыт только свежий, а окно прокручено наверх
  await button.click();
  await expect(page.locator('#patchNotes')).toBeVisible();
  expect(await page.locator('#patchNotes').evaluate(e => e.scrollTop)).toBe(0);
  expect(errors).toEqual([]);
});

for (const [name, open, dialog] of [
  ['патчноут', '#patchOpen', '#patchNotes'],
  ['достижения', '#awardsOpen', '#awards'],
])
  test(`${name}: Esc закрывает окно, и пробел не открывает его снова`, async ({ page }) => {
    const errors = await openGame(page);
    await page.click(open);
    await expect(page.locator(dialog)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator(dialog)).toBeHidden();
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
    await expect(page.locator(dialog)).toBeHidden();
    expect(errors).toEqual([]);
  });

// достижение, которое копится между партиями: у него есть счёт
const [LONG, long] = Object.entries(ACHIEVEMENTS).find(([, a]) => a.scope === 'total' && a.need > 1)!;

test('достижения: полученные отмечены, у остальных виден счёт', async ({ page }) => {
  const errors = await openGame(page, {
    achievements: '{"spin":true}',
    'achievement-count': `{"${LONG}":1}`,
  });
  await expect(page.locator('#awardsOpen')).toHaveText(`Достижения 1 / ${TOTAL}`);
  await page.click('#awardsOpen');
  await expect(page.locator('.award-row')).toHaveCount(TOTAL);
  const done = page.locator('.award-row.done');
  await expect(done).toHaveCount(1);
  await expect(done).toContainText('Открыта причмочка');
  await expect(done.locator('.award-count')).toHaveCount(0);
  const row = page.locator('.award-row', { hasText: long.name });
  await expect(row.locator('.award-count')).toHaveText(`1 / ${long.need}`);
  expect(errors).toEqual([]);
});

test('полученное достижение выезжает карточкой, уезжает само, а счётчик в меню растёт', async ({ page }) => {
  const errors = await openGame(page, { 'achievement-count': `{"${LONG}":${long.need - 1}}` });
  await page.click('[data-pack=boss]');
  await page.click('#play');
  await page.click('#bossPlay');
  await page.evaluate(async id => {
    const path = '/src/domain/mechanics/achievements.ts';
    (await import(path)).achieve(id);
  }, LONG);
  const toast = page.locator('.award-toast');
  await expect(toast).toHaveCount(1);
  await expect(toast).toContainText(`Достижение: ${long.name}`);
  await expect(page.locator('#awardsOpen')).toHaveText(`Достижения 1 / ${TOTAL}`);
  await expect(toast).toHaveCount(0, { timeout: 9000 });
  expect(errors).toEqual([]);
});
