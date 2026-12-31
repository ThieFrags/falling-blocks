import { defineConfig } from '@playwright/test';

// Свой порт, чтобы не мешать обычному npm run dev. Уже запущенная игра: BASE_URL=http://localhost:4173 npm run smoke
const external = process.env.BASE_URL;
const isCI = Boolean(process.env.CI);
const url = external ?? 'http://localhost:5199';

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  workers: isCI ? 2 : 4,
  retries: isCI ? 1 : 0,
  timeout: 60_000,
  reporter: 'list',
  // снимки одинаковы на всех системах: внутри текст, а не картинки
  snapshotPathTemplate: 'tests/browser/snapshots/{arg}{ext}',
  use: { baseURL: url, viewport: { width: 1300, height: 800 }, trace: isCI ? 'on-first-retry' : 'off' },
  // ритм, экраны и окна проверяем и в Firefox: Web Audio там другой, песня уже ломалась только в нём
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    {
      name: 'firefox',
      // Firefox на Linux изредка замирает, когда игра спрашивает задержку звука, см. ai-rules/project.md
      retries: 1,
      testMatch:
        /(glow|graphics|panels|perf|rhythm|screens|sound-lab|perk-lab|boss-lab|legend-sound|legends|windows)\.spec\.ts/,
      use: { browserName: 'firefox', launchOptions: { firefoxUserPrefs: { 'media.autoplay.default': 0 } } },
    },
  ],
  webServer: external
    ? undefined
    : { command: 'npx vite --port 5199 --strictPort --bypass-lock', url, reuseExistingServer: true },
});
