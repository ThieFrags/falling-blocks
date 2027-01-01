/** расчёт ограничителя: громкие места приглушает целиком, а не срезает верхушки */
// Срез верхушек и есть хрип. Здесь на время пика тише становится весь звук, и форма волны почти не меняется.
// Громкость заранее знает о пике: звук выходит чуть позже, чем пришёл, а за это время она успевает плавно съехать.

export const CEILING = 0.95; // выше этого на выходе не бывает; 1 это предел колонок
const LOOKAHEAD_SECONDS = 0.0015, // задержка всего звука: для «Ритмики» незаметна
  RELEASE_SECONDS = 0.2; // как плавно громкость возвращается; быстрее: слышно дрожание на низких нотах

export function createLimiter(sampleRate: number) {
  const ahead = Math.round(LOOKAHEAD_SECONDS * sampleRate),
    size = ahead + 1,
    release = 1 - Math.exp(-1 / (RELEASE_SECONDS * sampleRate));
  // кольца на последние size отсчётов: сам звук, нужная ему громкость и громкость после возврата
  const sound = new Float32Array(size),
    needed = new Float64Array(size).fill(1),
    eased = new Float64Array(size).fill(1);
  let at = 0,
    gain = 1,
    sum = size;

  // output может быть тем же массивом, что и input
  return function limit(input: Float32Array, output: Float32Array) {
    for (let i = 0; i < input.length; i++) {
      const level = Math.abs(input[i]);
      sound[at] = input[i];
      needed[at] = level > CEILING ? CEILING / level : 1;

      let lowest = 1;
      for (let k = 0; k < size; k++) if (needed[k] < lowest) lowest = needed[k];
      gain = Math.min(lowest, gain + (1 - gain) * release);

      // среднее по кольцу: вместо рывка громкость съезжает ровно к моменту пика
      sum += gain - eased[at];
      eased[at] = gain;

      at = (at + 1) % size;
      output[i] = sound[at] * Math.min(1, sum / size); // самый старый отсчёт: пришёл ahead назад
    }
  };
}
