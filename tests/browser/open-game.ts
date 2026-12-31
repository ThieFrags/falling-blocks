// Общее начало проверок интерфейса: игра с сохранениями и список ошибок страницы.
import type { Page } from '@playwright/test';

// правила этих режимов уже показаны: окна не откроются сами
export const MODES_SEEN = 'quiz,rhythm,boss,rogue,climb';

// свет и ЭЛТ здесь выключены, как в новой игре: без видеокарты они замедляют кадр. С ними играют smoke и glow
export async function openGame(page: Page, saved: Record<string, string> = {}) {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && /React|Warning/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(
    values => {
      // только если ещё не сохранено: после перезагрузки страницы должен остаться выбор игрока
      for (const key of ['glow', 'crt']) localStorage['blocks-' + key] ??= 'off';
      for (const [key, value] of Object.entries(values)) localStorage.setItem('blocks-' + key, value);
    },
    { guide: '1', 'guide-modes': MODES_SEEN, ...saved },
  );
  await page.goto('/');
  await page.waitForFunction(() => window.__game);
  return errors;
}

export const readSaved = (page: Page, key: string) =>
  page.evaluate(k => localStorage.getItem('blocks-' + k), key);
