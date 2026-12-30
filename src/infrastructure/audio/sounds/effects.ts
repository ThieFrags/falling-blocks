/** удары и взрывы */
import { nextEighth } from '../song/song-player';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';

// удар при сбросе пробелом
export function thud() {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  tone(t, 220, 'triangle', 1, 0.22, 35, audio.sfxBus);
  hiss(t, 900, 0.7, 0.18, audio.sfxBus, 'lowpass');
}

// взрыв ряда: чем больше рядов, тем длиннее и ярче
export function blast(n: number) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime + 0.04,
    len = 0.55 + n * 0.18;
  hiss(t, 1400, 1, len, audio.sfxBus, 'lowpass');
  tone(t, 130, 'sine', 1, len, 28, audio.sfxBus);
  // в «Ритмике» перебор начинается с ближайшей восьмой и в тональности песни
  const song = nextEighth();
  (song ? [24, 31, 36, 43, 48, 55].map(m => song.root + m) : [69, 73, 76, 81, 85, 88])
    .slice(0, 2 + n)
    .forEach((m, i) =>
      tone((song?.time ?? t + 0.06) + i * 0.065, noteToHz(m), 'square', 0.16, 0.2, 0, audio.sfxBus),
    );
}

// динамит: сухой щелчок, низкий удар и долгий рокот
export function bigBoom() {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  hiss(t, 5000, 0.9, 0.08, audio.sfxBus);
  tone(t, 160, 'sine', 1.5, 1.1, 22, audio.sfxBus);
  tone(t + 0.04, 75, 'triangle', 1.1, 1.3, 20, audio.sfxBus);
  hiss(t, 1700, 1.2, 0.5, audio.sfxBus, 'lowpass');
  hiss(t + 0.15, 500, 1.1, 1.3, audio.sfxBus, 'lowpass');
}

export function pickaxeHits(delays: number[]) {
  if (!audio.ctx) return;
  delays.forEach((ms, i) => {
    const t = audio.ctx!.currentTime + ms / 1000;
    tone(t, 1500 + i * 180, 'triangle', 0.5, 0.05, 700, audio.sfxBus);
    hiss(t, 2600, 0.5, 0.07, audio.sfxBus);
  });
  const end = audio.ctx.currentTime + delays[delays.length - 1] / 1000;
  hiss(end, 900, 0.9, 0.25, audio.sfxBus, 'lowpass');
}

export function waterRoar(ms: number) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime,
    len = ms / 1000;
  hiss(t, 420, 1, len, audio.sfxBus, 'lowpass');
  hiss(t + len * 0.25, 1300, 0.9, len * 0.7, audio.sfxBus, 'lowpass');
  hiss(t + len * 0.4, 4200, 0.25, len * 0.5, audio.sfxBus);
  tone(t, 55, 'sine', 0.9, len, 34, audio.sfxBus);
}

// проигрыш: глухой удар, аккорд сползает вниз, вдалеке два колокола
export function doomSound() {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime + 0.12, // музыка успевает оборваться
    bus = audio.sfxBus;
  tone(t, 95, 'sine', 1.3, 1.6, 24, bus);
  hiss(t, 320, 1, 0.9, bus, 'lowpass');
  [45, 48, 51, 57].forEach((n, i) => {
    tone(t + 0.1, noteToHz(n), 'sawtooth', 0.13, 3.2, noteToHz(n - 9 - i), bus);
    tone(t + 0.1, noteToHz(n) * 1.008, 'sawtooth', 0.1, 3.2, noteToHz(n - 9 - i), bus);
  });
  for (const [at, vol] of [
    [0.7, 0.4],
    [2.1, 0.28],
  ])
    [
      [1, 1],
      [2.02, 0.5],
      [2.76, 0.4],
      [5.4, 0.15],
    ].forEach(([k, part]) => tone(t + at, 146.8 * k, 'sine', vol * part, 2.8 / Math.sqrt(k), 0, bus));
}

// пакость на подходе: два издевательских «уа»
export function prankSound() {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  for (const i of [0, 1]) tone(t + i * 0.22, 420 - i * 90, 'sawtooth', 0.22, 0.2, 210 - i * 50, audio.sfxBus);
}

// ярость накопилась
export function furySound() {
  if (audio.ctx) tone(audio.ctx.currentTime, 200, 'sawtooth', 0.4, 0.5, 900, audio.sfxBus);
}

export function magnetSound() {
  if (audio.ctx) tone(audio.ctx.currentTime, 90, 'sawtooth', 0.5, 0.6, 500, audio.sfxBus);
}

// стрелка UPGRADER задела зубец
export function tickSound() {
  if (audio.ctx) tone(audio.ctx.currentTime, 1150, 'square', 0.12, 0.03, 700, audio.sfxBus);
}

// машина забрала ставку: три ноты вниз и шипение пара
export function loseSound() {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  [58, 55, 50].forEach((n, i) =>
    tone(t + i * 0.16, noteToHz(n), 'sawtooth', 0.22, i < 2 ? 0.15 : 0.5, noteToHz(n - 2), audio.sfxBus),
  );
  hiss(t + 0.3, 1800, 0.35, 0.6, audio.sfxBus, 'lowpass');
}

export function meow(angry: boolean) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  tone(t, angry ? 520 : 700, 'triangle', 0.5, 0.14, 980, audio.sfxBus);
  tone(t + 0.13, 960, 'triangle', 0.5, 0.3, angry ? 420 : 620, audio.sfxBus);
}

// щелчок меню; good: выбор сделан
export function clickSound(good: boolean) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  tone(t, 600, 'square', 0.2, 0.06, 0, audio.sfxBus);
  if (good) tone(t + 0.07, 900, 'square', 0.2, 0.12, 0, audio.sfxBus);
}
