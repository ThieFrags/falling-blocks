/** случайность партии */
// Всё случайное, что влияет на ход игры. Эффекты берут случайность отдельно, из app/common/dom:
// тогда партию можно повторить с тем же зерном, сколько бы искр ни было на экране.
type RandomSource = () => number;
let source: RandomSource = Math.random;

export const setRandomSource = (next: RandomSource) => (source = next);

// на время act числа идут через прослойку wrap, потом всё как было
export function withRandom<T>(wrap: (live: RandomSource) => RandomSource, act: () => T): T {
  const live = source;
  source = wrap(live);
  try {
    return act();
  } finally {
    source = live;
  }
}

// число от 0 до 1
export const dice = () => source();
export const random = (a: number, b: number) => a + dice() * (b - a);
export const randomInt = (a: number, b: number) => a + Math.floor(dice() * (b - a + 1));

// орёл или решка
export const coin = () => dice() < 0.5;

export const shuffle = <T>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// случайные числа с зерном: одно зерно всегда даёт один и тот же ряд
export function seededRandom(seed: number) {
  return (a = 1, b?: number) => {
    seed = (seed * 48271) % 2147483647;
    const v = seed / 2147483647;
    return b === undefined ? v * a : a + v * (b - a);
  };
}
export type SeededRandom = ReturnType<typeof seededRandom>;
