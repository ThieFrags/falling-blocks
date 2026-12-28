/** мелкие помощники без DOM */
// Object.keys, который помнит, что это ключи таблицы
export const keys = <K extends string>(table: Partial<Record<K, unknown>>) => Object.keys(table) as K[];

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

// plural(2, 'ряд', 'ряда', 'рядов') → '2 ряда'
export const plural = (n: number, one: string, few: string, many: string) => {
  const d = n % 10,
    h = n % 100;
  return n + ' ' + (d === 1 && h !== 11 ? one : d > 1 && d < 5 && (h < 12 || h > 14) ? few : many);
};
// 4000 → «4 секунды», 2500 → «2,5 секунды»
export const seconds = (ms: number) =>
  ms % 1000
    ? String(ms / 1000).replace('.', ',') + ' секунды'
    : plural(ms / 1000, 'секунду', 'секунды', 'секунд');
export const resources = (n: number) => plural(n, 'ресурс', 'ресурса', 'ресурсов');
