/** помощники картинки: элементы страницы, случайность эффектов */
// Холсты и слои, которые рисует цикл. React ставит их один раз и не убирает, поэтому null не проверяем.
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string | number) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = String(text);
  return e;
}

// случайность эффектов; для логики партии есть common/random
export const random = (a: number, b: number) => a + Math.random() * (b - a);

export const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join();

// в системе включено уменьшение движения
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// чтобы пробел не нажал кнопку, по которой только что кликнули
export const dropFocus = () => (document.activeElement as HTMLElement | null)?.blur();

export const stopAnimations = (e: Element) => e.getAnimations().forEach(a => a.cancel());
