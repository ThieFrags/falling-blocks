/** Стенд причмочек: подбор сборки, реальная партия и изоляция от сохранений. */
import { type Page, expect, test } from '@playwright/test';
import { keys, resources } from '../../src/domain/common/utils';
import { DIFFICULTIES } from '../../src/domain/config/shared/difficulty-levels';
import { TOOLS } from '../../src/domain/config/shared/tool-prices';
import { RUN_INCOME_SHARE } from '../../src/domain/config/modes/rogue-resource-income';
import { RELIC_LIMIT } from '../../src/domain/config/modes/rogue-rewards';
import { SHOP_PRICES } from '../../src/domain/config/modes/rogue-shop-prices';
import { RELICS_POWER, UPGRADES_POWER } from '../../src/domain/config/modes/rogue-upgrades';
import { RELICS, UPGRADES } from '../../src/domain/content/cards';

// «Ящик с припасами»: дробная часть остаётся на потом
const income = (level: number) =>
  String(Math.floor(level * UPGRADES_POWER.toolbox.resources * RUN_INCOME_SHARE));

function lab(page: Page) {
  const card = (id: string) => page.locator(`[data-perk="${id}"]`);
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  return {
    card,
    click,
    take: (id: string) => card(id).getByText('+ Взять').click(),
    remove: (id: string) => card(id).getByText('− Убрать').click(),
    level: (id: string, n: number) =>
      card(id)
        .getByRole('button', { name: `Уровень ${n}` })
        .click(),
    scene: (id: string) => page.getByLabel('Начать с').selectOption(id),
    search: page.getByRole('searchbox'),
    build: page.getByRole('region', { name: 'Моя сборка' }),
  };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/perks.html');
  await expect(page.getByRole('heading', { name: 'Стенд причмочек' })).toBeVisible();
});

test('все карточки доступны без достижений, описание следует за уровнем', async ({ page }) => {
  const { search, card, level, take, build, click } = lab(page);
  const all = page.locator('[data-perk]');
  expect(await all.evaluateAll(rows => rows.map(row => row.getAttribute('data-perk')))).toEqual([
    ...keys(UPGRADES),
    ...keys(RELICS),
  ]);
  await search.fill('ЛАВКЕ');
  await expect(all).toHaveCount(1);
  await level('discount', 2);
  await expect(card('discount')).toContainText(UPGRADES.discount.text(2));
  await take('discount');
  await expect(build).toContainText('Ур. 2');
  await level('discount', 1);
  await expect(build).toContainText('Ур. 1');
  await search.clear();
  await page.getByLabel('Направление сборки').selectOption('Цветной');
  await page.getByRole('tab', { name: /Редкие/ }).click();
  await take('spread');
  await expect(build).toContainText(RELICS.spread.name);
  await click('Убрать Скидочная карта');
  await expect(build).not.toContainText(UPGRADES.discount.name);
  await click('Очистить');
  await expect(build).toContainText('Пока пусто');
});

test('мешок расширяет лимит и снимается, когда остальные помещаются', async ({ page }) => {
  const { take, remove, card, build } = lab(page);
  const list = keys(RELICS).filter(id => id !== 'sack');
  for (const id of list.slice(0, RELIC_LIMIT)) await take(id);
  const extra = list[RELIC_LIMIT];
  await expect(card(extra).getByText('+ Взять')).toBeDisabled();
  await take('sack');
  await take(extra);
  await expect(build).toContainText(`из ${RELIC_LIMIT + RELICS_POWER.sack.slots}`);
  await expect(card('sack').getByText('− Убрать')).toBeDisabled();
  await remove(extra);
  await remove('sack');
  await expect(build).toContainText(`из ${RELIC_LIMIT}`);
});

test('в забеге цена меняется сразу, бонус входа повторяется с той же очередью', async ({ page }) => {
  const { take, remove, level, click, search } = lab(page);
  await take('toolbox');
  await take('heart');
  await take('shrapnel');
  await click('Запустить тест');
  const total = page.locator('.perk-trial p b').first();
  const next = () => page.locator('#next').evaluate(canvas => (canvas as HTMLCanvasElement).toDataURL());
  await expect(total).toHaveText(income(1));
  const queue = await next();
  const lives = DIFFICULTIES.normal.run.lives;
  await expect(page.locator('#runLives .px')).toHaveCount(lives + 1);
  await remove('heart');
  await expect(page.locator('#runLives .px')).toHaveCount(lives);
  await take('powder');
  await level('powder', 2);
  const dynamite = page.locator('#tool-tnt');
  const cost = TOOLS.tnt.cost.Y!;
  await expect(dynamite).toHaveAccessibleName(
    `Динамит: порох ${cost - 2 * UPGRADES_POWER.powder.cheaperByGunpowder}`,
  );
  await click('+10 каждого ресурса');
  await dynamite.click();
  await page.keyboard.press('Space');
  await expect(page.locator('#score')).not.toHaveText('0');
  await remove('powder');
  await expect(dynamite).toHaveAccessibleName(`Динамит: порох ${cost}`);
  await level('toolbox', 3);
  await click('Повторить');
  await expect(total).toHaveText(income(3));
  expect(await next()).toBe(queue);
  await expect(page.locator('#score')).toHaveText('0');
  await search.pressSequentially('test 1');
  await expect(search).toHaveValue('test 1');
  await expect(page.locator('#score')).toHaveText('0');
  await click('← В каталог');
  await expect(page.locator('#board')).toBeHidden();
});

test('викторина учитывает подсказку, лавка — скидку, босс — ступень и этаж', async ({ page }) => {
  const { take, click, scene, card } = lab(page);
  await take('hint');
  await scene('trivia');
  await click('Запустить тест');
  await expect(page.locator('#choices button:disabled')).toHaveCount(UPGRADES_POWER.hint.wrongOptions);
  await click('← В каталог');
  await take('discount');
  await scene('shop');
  await page.getByRole('checkbox').check();
  await click('Запустить тест');
  const heart = page.locator('#choiceCards button').filter({ hasText: 'Следующее будет дороже' });
  const price = Math.round(SHOP_PRICES.heart * (1 - UPGRADES_POWER.discount.priceShare));
  await expect(heart.locator('.price')).toHaveText(resources(price));
  await expect(card('discount').getByText('− Убрать')).toBeDisabled();
  await heart.click();
  await expect(page.locator('#runLives .px')).toHaveCount(DIFFICULTIES.normal.run.lives + 1);
  await click('← В каталог');
  await scene('boss');
  await page.getByLabel('Режим и сложность').selectOption('10');
  await page.getByRole('combobox', { name: 'Этаж', exact: true }).selectOption('6');
  await click('Запустить тест');
  await expect(page.locator('#bossName')).toHaveText('Король Черепан');
  await expect(page.locator('#runPanel')).toHaveAttribute('title', 'Подъём, ступень 10');
});

test('журнал сохраняет замер между визитами, прогресс и настройки игрока не меняются', async ({ page }) => {
  const { click, take } = lab(page);
  await page.evaluate(() => {
    localStorage.setItem('blocks-mode', 'classic');
    localStorage.setItem('blocks-best', '123');
  });
  await page.reload();
  await take('pockets');
  await click('Кот');
  await click('Запустить тест');
  await expect(page.locator('#tool-tnt')).toBeVisible();
  await expect(page.locator('#tool-fish')).toBeHidden();
  await click('Журнал тестов');
  await click('Добавить замер');
  const journal = page.getByLabel('Записи');
  await expect(journal).toHaveValue(/Глубокие карманы ур. 1/);
  await expect(journal).toHaveValue(/Сувениры: динамит(?!.*кот)/);
  await journal.fill((await journal.inputValue()) + 'Сравнить доход');
  await page.reload();
  await click('Журнал тестов');
  await expect(journal).toHaveValue(/Сравнить доход/);
  expect(
    await page.evaluate(() =>
      Object.entries(localStorage)
        .filter(([key]) => key.startsWith('blocks-'))
        .sort(),
    ),
  ).toEqual([
    ['blocks-best', '123'],
    ['blocks-mode', 'classic'],
  ]);
});

test('UPGRADER на стенде: машина открывается сценой', async ({ page }) => {
  const { take, click, scene } = lab(page);
  await take('hint');
  await scene('upgrader');
  await click('Запустить тест');
  await expect(page.locator('#upgraderItems .upg-tile')).not.toHaveCount(0);
  await page.keyboard.press('Escape');
  await click('← В каталог');
});
