/** запуск интерфейса */
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { $ } from '../common/dom';
import { App } from './app';

// flushSync: дальше сборка игры рисует на холстах, они уже должны быть на странице
export function mountUi() {
  const root = createRoot($('root'));
  flushSync(() => root.render(<App />));
}
