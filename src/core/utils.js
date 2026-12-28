/** мелкие помощники */
export const $ = id => document.getElementById(id);

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// случайность эффектов; для логики партии есть core/random
export const random = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// plural(2, 'ряд', 'ряда', 'рядов') → '2 ряда'
export const plural = (n, one, few, many) => {
  const d = n % 10,
    h = n % 100;
  return n + ' ' + (d === 1 && h !== 11 ? one : d > 1 && d < 5 && (h < 12 || h > 14) ? few : many);
};
// 4000 → «4 секунды», 2500 → «2,5 секунды»
export const seconds = ms =>
  ms % 1000
    ? String(ms / 1000).replace('.', ',') + ' секунды'
    : plural(ms / 1000, 'секунду', 'секунды', 'секунд');
export const resources = n => plural(n, 'ресурс', 'ресурса', 'ресурсов');

export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join();

// в системе включено уменьшение движения
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const stopAnimations = e => e.getAnimations().forEach(a => a.cancel());
