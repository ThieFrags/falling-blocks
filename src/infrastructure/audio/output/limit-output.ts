/** ставит ограничитель между игрой и колонками */
// oxlint-disable-next-line import/default -- адрес файла подставляет Vite, линтер о нём не знает
import workletUrl from './limiter-worklet?worker&url';

// Компрессор браузера не подходит: в Firefox и Chromium он звучит по-разному.
// Пока ограничитель грузится или если браузер его не умеет, звук идёт в колонки напрямую, как раньше.
export async function limitOutput(ctx: BaseAudioContext, mix: AudioNode) {
  try {
    await ctx.audioWorklet.addModule(workletUrl);
    const limiter = new AudioWorkletNode(ctx, 'limiter', {
      channelCount: 1, // весь звук игры моно
      channelCountMode: 'explicit',
      outputChannelCount: [1],
    });
    limiter.connect(ctx.destination);
    mix.disconnect(ctx.destination);
    mix.connect(limiter);
  } catch {
    // без ограничителя играть можно
  }
}
