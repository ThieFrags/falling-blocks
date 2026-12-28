/** сохранения в localStorage */
import type { Storage } from '../../domain/ports/ports';

// Единственное место, где игра обращается к localStorage. Он может быть недоступен.
export const STORAGE_PREFIX = 'blocks-';

export function canStore() {
  try {
    return !!localStorage;
  } catch (e) {
    return false;
  }
}

export const browserStorage: Storage = {
  load(key) {
    try {
      return localStorage.getItem(STORAGE_PREFIX + key);
    } catch (e) {
      return null;
    }
  },
  save(key, value) {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, value);
    } catch (e) {}
  },
};
