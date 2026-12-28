// Дымовая проверка: каждый пак запускается и играется без ошибок в консоли.
// Нужен запущенный npm run dev. Другой адрес: BASE_URL=http://localhost:4173 npm run smoke
import { chromium } from 'playwright';

const url = process.env.BASE_URL ?? 'http://localhost:5173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => localStorage.setItem('blocks-guide', '1')); // без обучения при первом заходе
await page.goto(url);

const packs = await page.$$eval('.pack', cards => cards.map(c => c.dataset.pack));
const KEYS = ['ArrowLeft', 'ArrowUp', 'Space', 'KeyC', 'ArrowRight', 'Digit2', 'KeyZ', 'Space'];
for (const pack of packs) {
  await page.goto(url);
  await page.click(`[data-pack=${pack}]`);
  await page.click('#play');
  // у битвы и «Подъёма» перед игрой свой экран
  for (const start of ['#bossPlay', '#climbPlay']) if (await page.isVisible(start)) await page.click(start);
  await page.waitForTimeout(400);
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press(KEYS[i % KEYS.length]);
    if (i % 10 === 0) await page.waitForTimeout(150);
  }
  const screen = await page.evaluate(() => document.body.dataset.screen);
  console.log(pack.padEnd(9), screen === 'game' ? 'ок' : 'не дошёл до игры: ' + screen);
  if (screen !== 'game') errors.push(pack + ': экран ' + screen);
}
await browser.close();
console.log(packs.length, 'паков, ошибок:', errors.length);
errors.forEach(e => console.log('  ' + e));
process.exit(errors.length ? 1 : 0);
