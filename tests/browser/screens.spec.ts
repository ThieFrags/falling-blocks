// Экраны вокруг партии: меню, выбор босса, «Подъём», карточки. Показывают сохранённое и слушаются клавиш.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openGame, readSaved } from './open-game';

const stateOf = (page: Page) => page.evaluate(() => window.__game.state.game.state);

async function openPack(page: Page, pack: string) {
  await page.click(`[data-pack=${pack}]`);
  await page.click('#play');
}

test('меню: выбранный пак запоминается, рекорды видны на карточках', async ({ page }) => {
  const errors = await openGame(page, {
    best: '12345',
    'run-best': '4',
    climb: '{"shards":60,"open":4,"step":3,"best":3,"levels":{}}',
  });
  await expect(page.locator('#menuBest')).toHaveText(/^Рекорд 12\s345$/);
  await expect(page.locator('[data-pack=rogue] .pack-info')).toHaveText('лучший этаж: 4 из 6');
  await expect(page.locator('[data-pack=climb] .pack-info')).toHaveText('ступень 4, осколков: 60');
  await expect(page.locator('#rhythmMode')).toHaveCount(0);
  await page.click('[data-pack=rhythm]');
  await expect(page.locator('[data-pack=rhythm]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.pack[aria-pressed=true]')).toHaveCount(1);
  await page.click('label:has(#rhythm-mode-hard)');
  await expect(page.locator('#rhythm-mode-hard')).toBeChecked();
  await expect(page.locator('#rhythmModeText')).toContainText('Только удары песни');
  expect([await readSaved(page, 'pack'), await readSaved(page, 'rhythm-mode')]).toEqual(['rhythm', 'hard']);
  expect(errors).toEqual([]);
});

test('меню после партии показывает новый рекорд', async ({ page }) => {
  const errors = await openGame(page);
  await expect(page.locator('#menuBest')).toBeEmpty();
  await openPack(page, 'classic');
  await expect(page.locator('#menuScreen')).toHaveCount(0);
  await page.evaluate(async () => {
    window.__game.state.game.score = 777;
    const path = '/src/domain/mechanics/match/match.ts';
    (await import(path)).gameOver();
  });
  await page.click('#menu');
  await expect(page.locator('#menuBest')).toHaveText('Рекорд 777');
  expect(errors).toEqual([]);
});

test('битва: выбор босса, сложности и вопросов сохраняется и попадает в бой', async ({ page }) => {
  const errors = await openGame(page, { 'boss-campaign': '2', 'boss-wins': '{"king":4}' });
  await openPack(page, 'boss');
  await expect(page.locator('[data-mode=campaign]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-mode=campaign]')).toHaveAttribute('data-won', '★ обычный');
  await expect(page.locator('.boss-card.won')).toHaveCount(2);
  await expect(page.locator('#bossAboutItems')).toHaveCount(0);
  await page.click('[data-mode=king]');
  await expect(page.locator('#bossAboutText')).toContainText('616 здоровья');
  await expect(page.locator('#bossAboutItems .throwable')).toHaveCount(3);
  await page.click('label:has(#bossLevel-nightmare)');
  await expect(page.locator('#bossAboutText')).toContainText('1109 здоровья');
  await page.click('label:has(#bossQuiz-none)');
  await page.click('#bossBack');
  await expect(page.locator('#menuScreen')).toBeVisible();
  await page.click('#play');
  await expect(page.locator('[data-mode=king]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#bossLevel-nightmare')).toBeChecked();
  await expect(page.locator('#bossQuiz-none')).toBeChecked();
  await page.click('#bossPlay');
  await expect(page.locator('#bossHpText')).toHaveText('1109 / 1109');
  expect(errors).toEqual([]);
});

test('битва: портреты живые, а холсты не пустые сразу после открытия', async ({ page }) => {
  await openGame(page);
  await page.click('[data-pack=boss]');
  const frames = await page.evaluate(async () => {
    document.getElementById('play')!.click();
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-boss=clown]')!;
    const first = canvas.toDataURL();
    const empty = document.createElement('canvas');
    Object.assign(empty, { width: canvas.width, height: canvas.height });
    const seen = new Set([first]);
    for (const until = performance.now() + 1500; performance.now() < until;) {
      await new Promise(requestAnimationFrame);
      seen.add(canvas.toDataURL());
    }
    return { isEmpty: first === empty.toDataURL(), different: seen.size };
  });
  expect(frames.isEmpty).toBe(false);
  expect(frames.different).toBeGreaterThan(1);
});

test('«Подъём»: закрытые ступени не выбрать, пробел после покупки не покупает ещё раз', async ({ page }) => {
  const errors = await openGame(page, {
    climb: '{"shards":60,"open":3,"step":3,"best":2,"levels":{}}',
  });
  await openPack(page, 'climb');
  await expect(page.locator('.climb-step:disabled')).toHaveCount(7);
  await expect(page.locator('.climb-step.active')).toHaveCount(3);
  await page.click('.climb-step:nth-child(2)');
  await expect(page.locator('.climb-step.active')).toHaveCount(2);
  const pouch = page.locator('.workshop-item', { hasText: 'Запас в дорогу' });
  await pouch.click();
  await page.keyboard.press('Space');
  await expect(page.locator('#climbShards')).toHaveText('52');
  await expect(pouch.locator('.pips .on')).toHaveCount(1);
  await expect(pouch.locator('.price')).toHaveText('16');
  await expect(page.locator('.workshop-item', { hasText: 'Крепкое сердце' })).toBeEnabled();
  expect(JSON.parse((await readSaved(page, 'climb'))!)).toMatchObject({
    shards: 52,
    step: 2,
    levels: { pouch: 1 },
  });
  await page.click('#climbPlay');
  await expect(page.locator('#gameScreen')).toBeVisible();
  expect(errors).toEqual([]);
});

// выбор посреди забега, без самого забега
const offer = (page: Page, freeRolls: number) =>
  page.evaluate(async rolls => {
    const { run, tools } = window.__game.state;
    window.__game.seed(11);
    Object.assign(tools.stock, { S: 3, I: 0, Y: 0 });
    Object.assign(run, { active: true, floor: 1, cards: { heart: 2 }, freeRolls: rolls });
    const path = '/src/domain/mechanics/rewards/rewards.ts';
    (await import(path)).offerCards('Выбери причмочку', () => {});
  }, freeRolls);

test('карточки: сменить можно, пока есть чем платить, цифра выбирает', async ({ page }) => {
  const errors = await openGame(page);
  await openPack(page, 'classic');
  await offer(page, 1);
  const reroll = page.locator('#choiceReroll');
  await expect(page.locator('#choiceCards .card')).toHaveCount(3);
  await expect(page.locator('#choiceBuild .build-item i')).toHaveText('2');
  await expect(reroll).toHaveText('Сменить бесплатно');
  await page.keyboard.press('KeyR');
  await expect(reroll).toHaveText('Сменить за 3 ресурса');
  const before = await page.locator('#choiceCards').innerText();
  await reroll.click();
  await expect(reroll).toBeDisabled();
  expect(await page.locator('#choiceCards').innerText()).not.toBe(before);
  await page.keyboard.press('Digit1');
  await expect(page.locator('#choiceScreen')).toHaveCount(0);
  await expect(page.locator('body')).toBeFocused();
  expect(await stateOf(page)).toBe('play');
  expect(errors).toEqual([]);
});

test('карточки: «Пропустить» закрывает выбор, и пробел снова роняет фигуру', async ({ page }) => {
  const errors = await openGame(page);
  await openPack(page, 'classic');
  await offer(page, 0);
  await page.click('#choiceSkip');
  await expect(page.locator('#choiceScreen')).toHaveCount(0);
  const pieces = () => page.evaluate(() => window.__game.state.game.pieces);
  const before = await pieces();
  await page.keyboard.press('Space');
  await expect.poll(pieces).toBe(before + 1);
  expect(errors).toEqual([]);
});
