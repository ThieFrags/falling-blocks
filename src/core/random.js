/** случайность партии */
// Всё случайное, что влияет на ход игры. Эффекты берут случайность отдельно, из core/utils:
// тогда партию можно повторить с тем же зерном, сколько бы искр ни было на экране.
let source = Math.random;

export const setRandomSource = next => (source = next);

// число от 0 до 1
export const dice = () => source();
export const random = (a, b) => a + dice() * (b - a);
export const randomInt = (a, b) => a + Math.floor(dice() * (b - a + 1));

export const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// случайные числа с зерном: одно зерно всегда даёт один и тот же ряд
export function seededRandom(seed) {
  return (a = 1, b) => {
    seed = (seed * 48271) % 2147483647;
    const v = seed / 2147483647;
    return b === undefined ? v * a : a + v * (b - a);
  };
}
