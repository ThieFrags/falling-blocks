/** помощники картинки: элементы страницы, случайность эффектов */
// элемент из index.html: разметка там постоянная, поэтому null не проверяем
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

export const stopAnimations = (e: Element) => e.getAnimations().forEach(a => a.cancel());
