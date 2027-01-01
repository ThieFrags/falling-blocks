/** мелкие помощники без DOM */
// Object.keys, который помнит, что это ключи таблицы
export const keys = <K extends string>(table: Partial<Record<K, unknown>>) => Object.keys(table) as K[];

// часть полей объекта
export const pick = <T, K extends keyof T>(from: T, fields: readonly K[]) =>
  Object.fromEntries(fields.map(field => [field, from[field]])) as Pick<T, K>;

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
// 0.35 → 35, 1.05 → 105
export const percent = (share: number) => Math.round(share * 100);
// пауза между шагами умножена на k: на какую долю изменилась скорость. Пауза ×0,75 это на 33% быстрее, а не на 25%
export const speedChange = (k: number) => Math.abs(1 / k - 1);
export const shareOf = (percents: number) => percents / 100;
// 200 → «0,2»
export const secondsShort = (ms: number) => decimal(ms / 1000);
// взрыв на 1 клетку во все стороны → «3×3»
export const squareText = (reach: number) => areaText({ x: reach, y: reach });
// на 1 вбок и на 2 вверх и вниз → «3×5»
export const areaText = ({ x, y }: { x: number; y: number }) => `${2 * x + 1}×${2 * y + 1}`;
// 4 → «4 нижних ряда»
export const bottomRows = (n: number) => plural(n, 'нижний ряд', 'нижних ряда', 'нижних рядов');
// 2 → «2», 1.5 → «1,5»
export const decimal = (n: number) => String(n).replace('.', ',');
// 3 → «3 ресурса», 0.5 → «0,5 ресурса»
export const resources = (n: number) =>
  Number.isInteger(n) ? plural(n, 'ресурс', 'ресурса', 'ресурсов') : decimal(n) + ' ресурса';
