// Легендарные боссы в самой игре: выбор, заставка, бой с клавиатуры, пауза, концовка.
import { type Page, expect, test } from '@playwright/test';
import { openGame, readSaved } from './open-game';

const BOSSES = ['magnitude', 'twins', 'eater', 'keeper', 'architect', 'singularity'];

async function openBattle(page: Page, choice: string) {
  const errors = await openGame(page);
  await page.locator('#modes [data-mode="boss"]').click();
  await page.locator('#play').click();
  await page.locator(`[data-legend="${choice}"]`).click();
  await page.locator('#bossPlay').click();
  await expect(page.locator('#cutscene')).toBeVisible();
  return errors;
}
const stage = (page: Page) => page.evaluate(() => window.__game.state.legend.stage);
const moves = (page: Page) => page.evaluate(() => window.__game.state.legend.battle?.moves ?? 0);

for (const boss of BOSSES)
  test(`${boss}: заставка, бой и победа без ошибок`, async ({ page }) => {
    const errors = await openBattle(page, boss);
    // вся заставка по кускам: ждать её целиком долго
    await page.evaluate(async () => {
      const { legend } = window.__game.state,
        total = legend.left;
      for (let k = 0.02; k < 1; k += 0.03) {
        legend.left = total * (1 - k);
        await new Promise(requestAnimationFrame);
      }
    });
    await expect.poll(() => stage(page)).toBe('fight');
    await expect
      .poll(
        async () => {
          for (const key of ['ArrowLeft', 'KeyX', 'ArrowUp', 'Space']) await page.keyboard.press(key);
          return moves(page);
        },
        { timeout: 20_000 },
      )
      .toBeGreaterThan(1);
    await page.evaluate(() => {
      const { battle } = window.__game.state.legend;
      Object.assign(battle!, { hp: 0, steps: [], flyer: null, status: 'won' });
      battle!.events.push({ kind: 'won' });
    });
    await expect.poll(() => stage(page)).toBe('outro');
    await expect(page.locator('#legendOver')).toBeVisible({ timeout: 15_000 });
    expect(await readSaved(page, 'legend-wins')).toContain(boss);
    await page.locator('#legendNext').click();
    await expect(page.locator(`[data-legend="${boss}"]`)).toHaveClass(/won/);
    expect(errors).toEqual([]);
  });

test('пробел пропускает заставку, пауза открывается и закрывается, выход ведёт к выбору', async ({
  page,
}) => {
  const errors = await openBattle(page, 'rush');
  await expect(page.locator('#legendRound')).toHaveText('БОСС РАШ: 1 из 6');
  await page.keyboard.press('Space');
  await expect(page.locator('#cutscene')).toHaveCount(0);
  await page.keyboard.press('KeyP');
  await expect(page.locator('#legendOver')).toContainText('Пауза');
  await page.keyboard.press('KeyP');
  await expect(page.locator('#legendOver')).toHaveCount(0);
  await page.locator('#pause').click();
  await page.locator('#legendLeave').click();
  await expect(page.locator('#legendCards')).toBeVisible();
  // после легендарного обычный бой запускается как раньше
  await page.locator('#bossCards [data-mode="campaign"]').click();
  await page.locator('#bossPlay').click();
  await expect(page.locator('body')).toHaveAttribute('data-screen', 'game');
  expect(errors).toEqual([]);
});

test('клавиши игрока: занятая стрелкой возвращается к обычной, F свободна, если у босса нет приёма', async ({
  page,
}) => {
  await openBattle(page, 'keeper');
  await page.keyboard.press('Space');
  await page.evaluate(() =>
    Object.assign(window.__game.state.settings.binds, { drop: ['ArrowUp'], hold: ['KeyF'] }),
  );
  await expect(page.locator('.legend-keys')).toContainText('Пробел');
  await expect.poll(() => page.evaluate(() => window.__game.state.legend.battle!.stage)).toBe('flight');
  await page.keyboard.press('KeyF');
  expect(await page.evaluate(() => window.__game.state.legend.battle!.queue.held)).not.toBeNull();
  await page.keyboard.press('Space');
  await expect.poll(() => moves(page)).toBe(1);
});

test('пауза останавливает звук, а выход с неё возвращает; выбор босса помнится', async ({ page }) => {
  await openBattle(page, 'magnitude');
  const sound = () => page.evaluate(() => window.__game.state.audio.ctx?.state);
  await expect.poll(sound).toBe('running');
  await page.keyboard.press('KeyP');
  await expect.poll(sound).toBe('suspended');
  await page.locator('#legendLeave').click();
  await expect.poll(sound).toBe('running');
  await expect(page.locator('[data-legend="magnitude"]')).toHaveAttribute('aria-pressed', 'true');
});
