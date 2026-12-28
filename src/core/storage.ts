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

export function load(key: string) {
  try {
    return localStorage.getItem(STORAGE_PREFIX + key);
  } catch (e) {
    return null;
  }
}

export function loadNumber(key: string, fallback: number) {
  const v = load(key);
  return v === null || Number.isNaN(+v) ? fallback : +v;
}

// что лежит в хранилище, проверяет тот, кто читает
export function loadJson(key: string): unknown {
  try {
    return JSON.parse(load(key) ?? 'null');
  } catch (e) {
    return null;
  }
}

export function save(key: string, value: string | number) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, String(value));
  } catch (e) {}
}
