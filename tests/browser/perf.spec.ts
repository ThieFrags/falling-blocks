// Замер, а не проверка: сколько времени занимает кадр в спокойной и в тяжёлой сцене. Запуск: npm run perf
import { test } from '@playwright/test';

const SCENES = {
  'спокойно, классика': { pack: 'classic', tool: '' },
  'бой, динамит и взрывы': { pack: 'boss', tool: 'tnt' },
  'рогалик, динамит и взрывы': { pack: 'rogue', tool: 'tnt' },
};

// вторая тройка: то же со слоем света и ЭЛТ, см. effects/glow
const RUNS = Object.entries(SCENES).flatMap(([name, scene]) => [
  { name, isLit: false, ...scene },
  { name: name + ' + свет и ЭЛТ', isLit: true, ...scene },
]);

for (const { name, pack, tool, isLit } of RUNS)
  test(name, async ({ page }) => {
    await page.addInitScript(isOn => {
      localStorage.setItem('blocks-guide', '1');
      for (const key of ['glow', 'crt']) localStorage.setItem('blocks-' + key, isOn ? 'on' : 'off');
      const work: number[] = [];
      const gaps: number[] = [];
      const next = window.requestAnimationFrame.bind(window);
      let before = 0;
      window.requestAnimationFrame = callback =>
        next(time => {
          const start = performance.now();
          callback(time);
          work.push(performance.now() - start);
          if (before) gaps.push(time - before);
          before = time;
        });
      Object.assign(window, { __frames: { work, gaps } });
    }, isLit);
    await page.goto('/');
    await page.waitForFunction(() => window.__game);
    await page.click(`[data-pack=${pack}]`);
    await page.click('#play');
    if (await page.isVisible('#bossPlay')) await page.click('#bossPlay');
    await page.waitForTimeout(500);
    if (pack === 'rogue') for (let i = 0; i < 2; i++) await page.keyboard.press('Digit1');
    await page.waitForTimeout(3000); // выход босса и плашка комнаты
    const result = await page.evaluate(async applyTool => {
      const { game, tools, settings, quiz, run } = window.__game.state;
      const { work, gaps } = (window as unknown as { __frames: { work: number[]; gaps: number[] } }).__frames;
      work.length = gaps.length = 0;
      const press = (code: string) => {
        for (const type of ['keydown', 'keyup'])
          dispatchEvent(new KeyboardEvent(type, { code, cancelable: true }));
      };
      const end = performance.now() + 6000;
      while (performance.now() < end) {
        // партия не должна закончиться или встать на вопросе
        quiz.locked = false;
        run.lives = 9;
        if (game.grid[6].some(Boolean)) for (let y = 0; y < 12; y++) game.grid[y] = Array(10).fill(null);
        if (applyTool) {
          tools.stock.Y = 9;
          press(settings.binds[applyTool][0]);
        }
        press(settings.binds.drop[0]);
        await new Promise(done => setTimeout(done, 300));
      }
      const at = (list: number[], part: number) =>
        [...list].sort((a, b) => a - b)[Math.floor(list.length * part)];
      const show = (list: number[]) =>
        `половина до ${at(list, 0.5).toFixed(1)} мс, 95% до ${at(list, 0.95).toFixed(1)} мс`;
      return `кадров ${work.length}; код: ${show(work)}; между кадрами: ${show(gaps)}; состояние ${game.state}`;
    }, tool);
    console.log(`${name}: ${result}`);
  });
