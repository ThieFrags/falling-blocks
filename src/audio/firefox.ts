/** чего Tone.js не хватает в Firefox */
// Tone.js рассчитывает на полный Web Audio, а в Firefox нет двух вещей, и без них песня не запускается.
// Добавляем только недостающее, в остальных браузерах эта функция ничего не делает.
const LISTENER = [
  'positionX',
  'positionY',
  'positionZ',
  'forwardX',
  'forwardY',
  'forwardZ',
  'upX',
  'upY',
  'upZ',
];

export function fillAudioGaps(ctx: AudioContext) {
  // положение слушателя: объёмного звука в игре нет, но Tone.js требует эти параметры при запуске
  for (const name of LISTENER)
    if (!(name in ctx.listener)) Object.defineProperty(ctx.listener, name, { value: ctx.createGain().gain });

  // «остановись на текущем значении»: Tone.js зовёт это, только когда дальше событий нет,
  // поэтому достаточно убрать всё, что позже момента time
  const param = AudioParam.prototype;
  if (!('cancelAndHoldAtTime' in param))
    Object.defineProperty(param, 'cancelAndHoldAtTime', {
      value(this: AudioParam, time: number) {
        return this.cancelScheduledValues(time + 1 / ctx.sampleRate);
      },
    });
}
