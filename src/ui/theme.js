/** цвета вида в CSS */
import { THEMES } from '../config/themes';
import { game } from '../core/state';
import { drawBackground } from '../render/scene';

export const THEME_COLORS = ['bg', 'panel', 'line', 'well', 'fg', 'dim', 'accent'];

// цвета темы становятся CSS-переменными элемента; по умолчанию всей страницы
export function setThemeColors(themeKey, target = document.documentElement) {
  for (const name of THEME_COLORS) target.style.setProperty('--' + name, THEMES[themeKey][name]);
}

export function applyTheme(themeKey) {
  game.theme = themeKey;
  setThemeColors(themeKey);
  drawBackground();
}
