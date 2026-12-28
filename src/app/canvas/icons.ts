/** пиксельные картинки */
import type { IconKey, IngredientKey } from '../../domain/types';
import { ICONS, ICON_COLORS } from '../../domain/content/icons';
import { ITEMS } from '../../domain/content/recipes';
import { el } from '../common/dom';

// пиксельная картинка из content/icons; color заменяет букву m (материал инструмента)
export function paintIcon(c: HTMLCanvasElement, name: IconKey, color?: string) {
  const rows = ICONS[name].split(' ');
  c.width = rows[0].length;
  c.height = rows.length;
  const g = c.getContext('2d')!;
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      g.fillStyle = ICON_COLORS[ch === 'm' && color ? color : ch];
      g.fillRect(x, y, 1, 1);
    }),
  );
}

export function icon(name: IconKey, color?: string) {
  const c = el('canvas', 'px');
  c.setAttribute('aria-hidden', 'true');
  paintIcon(c, name, color);
  return c;
}

export const itemIcon = (k: IngredientKey) => icon(ITEMS[k][1] as IconKey);
