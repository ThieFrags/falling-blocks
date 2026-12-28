// Контрольный прогон: бот играет каждый пак с одним и тем же зерном, а ход партии сверяется со снимком.
// Снимок изменился, хотя правила не трогали: порядок вызовов в логике стал другим, это ошибка.
// Правила изменили намеренно: npm run replay -- --update-snapshots
import { expect, test } from '@playwright/test';
import { PACKS } from '../../src/domain/content/packs';
import { playMatch, prepareReplay } from './bot';

const SECONDS = 120;

for (const pack of Object.keys(PACKS))
  for (const seed of [7, 2026])
    test(`${pack}, зерно ${seed}`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.stack ?? e.message));
      await prepareReplay(page);
      const log = await playMatch(page, pack, seed, SECONDS);
      expect(errors).toEqual([]);
      expect(log).toMatchSnapshot(`${pack}-${seed}.txt`);
    });
