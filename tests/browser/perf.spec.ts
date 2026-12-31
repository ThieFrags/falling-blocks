// Замер, а не проверка: сколько времени занимает кадр в спокойной сцене, в тяжёлой и под большими эффектами.
// Запуск: npm run perf, одна сцена: npm run perf -- -g "радуга". Рядом ничего не запускать: числа поплывут.
// «Код» это наш обработчик кадра. Фильтры и сборку слоёв браузер делает после него, их видно только между кадрами.
import { test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { launch } from './launch';

const MATCHES = {
  'спокойно, классика': { pack: 'classic', tool: '' },
  'бой, динамит и взрывы': { pack: 'boss', tool: 'tnt' },
  'рогалик, динамит и взрывы': { pack: 'rogue', tool: 'tnt' },
};

// rows: сколько рядов взрывается в тот же миг
const EFFECTS = {
  радуга: { cues: ['rainbow'], rows: 1 },
  'волна из ведра': { cues: ['tsunami'], rows: 0 },
  'волна, радуга и четыре ряда': { cues: ['tsunami', 'rainbow'], rows: 4 },
};
const EFFECT_REPEATS = 4;

interface Frames {
  work: number[];
  gaps: number[];
}

async function openMatch(page: Page, pack: string, isLit: boolean) {
  await page.addInitScript(isOn => {
    localStorage.setItem('blocks-guide', '1');
    localStorage.setItem('blocks-guide-modes', 'quiz,rhythm,boss,rogue,climb');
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
  await launch(page, pack);
  await page.waitForTimeout(500);
}

function report(name: string, { work, gaps }: Frames) {
  const show = (list: number[]) => {
    const sorted = [...list].sort((a, b) => a - b);
    const at = (part: number) => sorted[Math.floor((sorted.length - 1) * part)].toFixed(1);
    const mean = list.reduce((sum, ms) => sum + ms, 0) / list.length;
    return `половина до ${at(0.5)}, 95% до ${at(0.95)}, худший ${at(1)}, в среднем ${mean.toFixed(1)} мс`;
  };
  const browser = test.info().project.name;
  console.log(`${browser}, ${name}: кадров ${work.length}; между кадрами: ${show(gaps)}; код: ${show(work)}`);
}

// то же без слоя света и ЭЛТ и с ним, см. effects/glow
for (const isLit of [false, true]) {
  const suffix = isLit ? ' + свет и ЭЛТ' : '';

  for (const [scene, { pack, tool }] of Object.entries(MATCHES))
    test(scene + suffix, async ({ page }) => {
      await openMatch(page, pack, isLit);
      if (pack === 'rogue') for (let i = 0; i < 2; i++) await page.keyboard.press('Digit1');
      await page.waitForTimeout(3000); // выход босса и плашка комнаты
      const frames = await page.evaluate(async applyTool => {
        const { game, tools, settings, quiz, run } = window.__game.state;
        const { work, gaps } = (window as unknown as { __frames: Frames }).__frames;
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
        return { work, gaps };
      }, tool);
      report(scene + suffix, frames);
    });

  for (const [scene, effect] of Object.entries(EFFECTS))
    test(scene + suffix, async ({ page }) => {
      await openMatch(page, 'nature', isLit);
      await page.waitForTimeout(1500); // слой света успевает загрузиться
      const frames = await page.evaluate(
        async ({ cues, rows, repeats }) => {
          const load = (path: string) => import(path);
          const { showStage } = await load('/src/app/effects/stage.ts');
          const { rowsFx } = await load('/src/app/effects/particles.ts');
          const { game, fx } = window.__game.state;
          const { work, gaps } = (window as unknown as { __frames: Frames }).__frames;
          const colors = ['#38c6ea', '#f8c734', '#a874f2', '#5ccb55'];
          const seen: Frames = { work: [], gaps: [] };
          for (let i = 0; i < repeats; i++) {
            // полстакана блоков; в каждом ряду дырка, чтобы ряды не собирались сами
            for (let y = 0; y < 20; y++)
              for (let x = 0; x < 10; x++)
                game.grid[y][x] = y > 9 && x !== y % 10 ? colors[(x * 3 + y * 5) % colors.length] : null;
            for (const kind of cues) showStage.play({ kind }, () => {});
            if (rows) rowsFx([16, 17, 18, 19].slice(-rows));
            work.length = gaps.length = 0;
            while (fx.shows.length || fx.particles.length) await new Promise(done => setTimeout(done, 20));
            seen.work.push(...work);
            seen.gaps.push(...gaps);
            await new Promise(done => setTimeout(done, 300));
          }
          return seen;
        },
        { ...effect, repeats: EFFECT_REPEATS },
      );
      report(scene + suffix, frames);
    });
}
