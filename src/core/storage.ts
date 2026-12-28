/** чтение и запись сохранений */
import { storage } from './ports';

export const load = (key: string) => storage.load(key);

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

export const save = (key: string, value: string | number) => storage.save(key, String(value));
