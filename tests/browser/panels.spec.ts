// Игровой экран: вопросы, крафт, пауза, итоги, бой и забег. Панели показывают состояние и слушаются мыши и клавиш.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openGame } from './open-game';

async function play(page: Page, pack: string) {
  await page.click(`[data-pack=${pack}]`);
  await page.click('#play');
  if (await page.isVisible('#bossPlay')) await page.click('#bossPlay');
  await expect(page.locator('#gameScreen')).toBeVisible();
}

const stateOf = (page: Page) => page.evaluate(() => window.__game.state.game.state);

// вызвать функцию логики напрямую: ждать нужного вопроса или комнаты в тесте слишком долго
const call = (page: Page, file: string, name: string, ...args: unknown[]) =>
  page.evaluate(
    async ([file, name, args]) => {
      const path = `/src/domain/mechanics/${file}.ts`;
      (await import(path))[name as string](...(args as unknown[]));
    },
    [file, name, args] as const,
  );

test('вся страница живёт в одном корне', async ({ page }) => {
  const errors = await openGame(page);
  const outside = await page.evaluate(() =>
    [...document.body.children].filter(e => e.id !== 'root' && e.tagName !== 'SCRIPT').map(e => e.tagName),
  );
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});

test('игра не ходит в сеть: шрифты лежат в проекте', async ({ page, baseURL, browserName }) => {
  const outside: string[] = [];
  const fonts: number[] = [];
  page.on('request', request => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(baseURL!)) outside.push(request.url());
  });
  page.on('response', response => {
    if (response.url().includes('.woff2')) fonts.push(response.status());
  });
  const errors = await openGame(page);
  await expect.poll(() => fonts.length).toBeGreaterThanOrEqual(4); // два шрифта, кириллица и латиница
  expect(fonts.filter(status => status >= 400)).toEqual([]);
  // Chromium 161 без окна срывает загрузку любого шрифта с толщиной 500, поэтому итог смотрим в Firefox
  if (browserName === 'firefox') {
    const loaded = () =>
      page.evaluate(() =>
        [...document.fonts]
          .filter(f => f.status === 'loaded')
          .map(f => f.family)
          .join(),
      );
    await expect.poll(loaded).toContain('Pixelify Sans Variable');
    await expect.poll(loaded).toContain('Golos Text Variable');
  }
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});

test('вопрос: цифра отвечает, серия растёт, Esc закрывает и обнуляет её', async ({ page }) => {
  const errors = await openGame(page);
  await play(page, 'nature46');
  await call(page, 'questions/quiz', 'openQuiz', 'rot');
  await expect(page.locator('#choices button')).toHaveCount(4);
  await expect(page.locator('#qtitle')).toHaveText('Окружающий мир, 4–6 класс');
  await expect(page.locator('body')).toBeFocused(); // пробел не выберет ответ сам
  const right = await page.evaluate(() => {
    const { options, solution } = window.__game.state.quiz;
    return options.indexOf(solution) + 1;
  });
  await page.keyboard.press(`Digit${right}`);
  await expect(page.locator('#quiz')).toHaveCount(0);
  await expect(page.locator('#streak')).toHaveText('1');
  await expect(page.locator('#pips .on')).toHaveCount(1);
  await call(page, 'questions/quiz', 'openQuiz', 'rot');
  await expect(page.locator('#quiz')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#quiz')).toHaveCount(0);
  await expect(page.locator('#streak')).toHaveText('0');
  expect(errors).toEqual([]);
});

test('вопрос: убранный подсказкой вариант не выбрать ни мышью, ни цифрой', async ({ page }) => {
  const errors = await openGame(page);
  await play(page, 'nature46');
  await call(page, 'questions/quiz', 'openQuiz', 'rot');
  const wrong = await page.evaluate(() => {
    const { quiz } = window.__game.state;
    const option = quiz.options.findIndex((o: string) => o !== quiz.solution);
    quiz.hints = [{ option, by: { icon: 'cat', name: 'Подсказка' } }];
    return option;
  });
  const button = page.locator('#choices button').nth(wrong);
  await expect(button).toBeDisabled();
  await expect(button).toContainText('не это');
  await page.keyboard.press(`Digit${wrong + 1}`);
  expect(await stateOf(page)).toBe('quiz');
  expect(errors).toEqual([]);
});

test('крафт: рецепт собирается мышью и клавишами, правая кнопка очищает клетку', async ({ page }) => {
  const errors = await openGame(page);
  await play(page, 'craft');
  const items = await page.evaluate(async () => {
    const path = '/src/domain/mechanics/questions/quiz.ts';
    const { closeQuiz, openQuiz } = await import(path);
    const { game, quiz } = window.__game.state;
    do {
      if (game.state === 'quiz') closeQuiz();
      openQuiz('rot');
    } while (quiz.craft.mode !== 'full');
    return quiz.craft.cells.map((cell: string | null) => cell && quiz.craft.items.indexOf(cell) + 1);
  });
  const slots = page.locator('#craft .grid .slot');
  await expect(page.locator('#craft .hint')).toHaveText('Выбери предмет и клетки');
  await page.locator('.bar button').first().click();
  await expect(page.locator('.bar button').first()).toHaveAttribute('aria-pressed', 'true');
  await slots.first().click();
  await expect(slots.first().locator('canvas')).toHaveCount(1);
  await slots.first().click({ button: 'right' });
  await expect(slots.first().locator('canvas')).toHaveCount(0);
  for (const [i, item] of items.entries()) {
    if (!item) continue;
    await page.keyboard.press(`Digit${item}`);
    await slots.nth(i).click();
  }
  await page.keyboard.press('Enter');
  await expect(page.locator('#quiz')).toHaveCount(0);
  await expect(page.locator('#streak')).toHaveText('1');
  expect(errors).toEqual([]);
});

test('пауза: клавиша и кнопка, после «Продолжить» пробел роняет фигуру, а не жмёт кнопку', async ({
  page,
}) => {
  const errors = await openGame(page);
  await play(page, 'classic');
  await page.keyboard.press('KeyP');
  await expect(page.locator('#msg')).toHaveText('Пауза');
  await page.keyboard.press('KeyP');
  await expect(page.locator('#over')).toHaveCount(0);
  await page.click('#pause');
  expect(await stateOf(page)).toBe('pause');
  await page.click('#start');
  await expect(page.locator('#over')).toHaveCount(0);
  const pieces = () => page.evaluate(() => window.__game.state.game.pieces);
  const before = await pieces();
  await page.keyboard.press('Space');
  await expect.poll(pieces).toBe(before + 1);
  expect(await stateOf(page)).toBe('play');
  expect(errors).toEqual([]);
});

test('проигрыш: итоги, рекорд и новая партия с чистым счётом', async ({ page }) => {
  const errors = await openGame(page);
  await play(page, 'classic');
  await page.evaluate(() => Object.assign(window.__game.state.game, { score: 4321, lines: 12 }));
  await expect(page.locator('#score')).toHaveText(/^4\s321$/);
  await call(page, 'match/match', 'gameOver');
  await expect(page.locator('#over')).toHaveClass(/dead/);
  await expect(page.locator('#result')).toContainText('Линии12');
  await expect(page.locator('#result .record')).toHaveText('Новый рекорд!');
  await page.click('#start');
  await expect(page.locator('#over')).toHaveCount(0);
  await expect(page.locator('#score')).toHaveText('0');
  await expect(page.locator('#best')).toHaveText(/^4\s321$/);
  expect(errors).toEqual([]);
});

test('крафтовая панель: предмет срабатывает по нажатию мышью и списывает ресурсы', async ({ page }) => {
  const errors = await openGame(page);
  await play(page, 'classic');
  const tnt = page.locator('#tool-tnt');
  await expect(tnt).toBeDisabled();
  await expect(page.locator('#tool-cart')).toBeHidden(); // только по чертежу в забеге
  await page.evaluate(() => {
    window.__game.state.tools.stock.Y = 4;
  });
  await expect(tnt).toBeEnabled();
  await expect(tnt.locator('.need')).toHaveText('3/3');
  await tnt.hover();
  await page.mouse.down();
  await expect(page.locator('#res-Y b')).toHaveText('1'); // ещё не отпустили
  await page.mouse.up();
  await expect(page.locator('#res-Y b')).toHaveText('1');
  await expect(page.locator('#pop')).toHaveText('Динамит! Наведи и брось');
  expect(errors).toEqual([]);
});

test('бой: здоровье, ярость и пакости видны сразу, после выхода в меню их нет', async ({ page }) => {
  const errors = await openGame(page);
  await play(page, 'boss');
  await expect(page.locator('#bossName')).toHaveText('Гад из табакерки');
  await expect(page.locator('#bossRound')).toHaveText('раунд 1 из 7, обычный');
  await expect(page.locator('#bossSprite')).toBeVisible();
  await page.evaluate(() => {
    const { boss } = window.__game.state;
    Object.assign(boss, { hp: 50, curses: { hive: 60000 }, slippery: 2 });
  });
  await expect(page.locator('#bossHpText')).toHaveText('50 / 175');
  await expect(page.locator('#bossbox')).toHaveClass('rage');
  await expect(page.locator('.curse')).toHaveCount(2);
  await expect(page.locator('body')).toHaveClass(/boss/);
  await expect.poll(() => stateOf(page)).toBe('play');
  await page.keyboard.press('KeyP');
  await page.click('#menu');
  await expect(page.locator('body')).not.toHaveClass(/boss/);
  await expect(page.locator('#bossSprite')).toBeHidden();
  expect(errors).toEqual([]);
});

test('забег: жизни, цель, ярость по клику и сборка на паузе', async ({ page }) => {
  const errors = await openGame(page);
  await play(page, 'rogue');
  for (let i = 0; i < 2; i++) await page.keyboard.press('Digit1'); // сложность и первая карточка
  await expect.poll(() => stateOf(page)).toBe('play');
  await expect(page.locator('#runFloor')).toHaveText('Этаж 1');
  // первая карточка случайная и может подействовать сразу, поэтому сборку задаём сами
  await page.evaluate(() =>
    Object.assign(window.__game.state.run, { lives: 3, fury: 100, furyLeft: 0, cards: { temper: 1 } }),
  );
  await expect(page.locator('#runLives canvas')).toHaveCount(3);
  await expect(page.locator('#furyPanel')).toHaveClass(/ready/);
  await expect(page.locator('#runGoalName')).not.toBeEmpty();
  // плашка комнаты держит управление, поэтому жмём, пока ярость не начнётся
  await expect(async () => {
    await page.click('#furyPanel');
    expect(await page.evaluate(() => window.__game.state.run.furyLeft)).toBeGreaterThan(0);
  }).toPass({ timeout: 8000 });
  await expect(page.locator('#furyText')).toHaveText(/^\d с$/);
  await page.keyboard.press('KeyP');
  await expect(page.locator('#pauseBuild .build-item')).toHaveCount(1);
  expect(errors).toEqual([]);
});
