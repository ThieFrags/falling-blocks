// Общее начало проверок интерфейса: игра с сохранениями и список ошибок страницы.
import type { Page } from '@playwright/test';

export async function openGame(page: Page, saved: Record<string, string> = {}) {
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

export const readSaved = (page: Page, key: string) =>
  page.evaluate(k => localStorage.getItem('blocks-' + k), key);
