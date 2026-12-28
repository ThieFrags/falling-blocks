/** localStorage */
// Единственное место, где игра обращается к localStorage. Он может быть недоступен.
export const STORAGE_PREFIX = 'blocks-';

export function canStore() {
  try {
    return !!localStorage;
  } catch (e) {
    return false;
  }
}

export function load(key) {
  try {
    return localStorage.getItem(STORAGE_PREFIX + key);
  } catch (e) {
    return null;
  }
}

export function loadNumber(key, fallback) {
  const v = load(key);
  return v === null || Number.isNaN(+v) ? fallback : +v;
}

export function loadJson(key) {
  try {
    return JSON.parse(load(key));
  } catch (e) {
    return null;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, value);
  } catch (e) {}
}
