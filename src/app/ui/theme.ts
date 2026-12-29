/** цвета вида в CSS */
import type { CSSProperties } from 'react';
import type { ThemeKey } from '../../domain/types';
import { game } from '../../domain/state/state';
import { drawBackground } from '../canvas/scenery/scene';
import { THEMES } from '../canvas/scenery/themes';

const COLORS = ['bg', 'panel', 'line', 'well', 'fg', 'dim', 'accent'] as const;

const cssColors = (theme: ThemeKey) => COLORS.map(name => [`--${name}`, THEMES[theme][name]] as const);

// карточка в цветах своего вида, а не всей страницы
export const themeStyle = (theme: ThemeKey) => Object.fromEntries(cssColors(theme)) as CSSProperties;

// цвета и фон всей страницы
export function applyTheme() {
  for (const [name, color] of cssColors(game.theme)) document.documentElement.style.setProperty(name, color);
  drawBackground();
}
