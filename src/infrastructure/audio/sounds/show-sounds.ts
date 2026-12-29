/** звуки больших эффектов */
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';

// зарядка лазера и девять проходов
export function laserCharge() {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  tone(t, 90, 'sawtooth', 0.35, 0.5, 900, audio.sfxBus); // зарядка
  for (let i = 0; i < 9; i++) {
    tone(t + 0.3 + i * 0.15, 1500 - i * 60, 'sawtooth', 0.22, 0.16, 220, audio.sfxBus);
    hiss(t + 0.3 + i * 0.15, 3000, 0.25, 0.1, audio.sfxBus);
  }
}

export function laserHit() {
  if (audio.ctx) tone(audio.ctx.currentTime, 70, 'sine', 1.4, 1.3, 20, audio.sfxBus);
}

export function rainbowSound() {
  if (audio.ctx)
    [72, 76, 79, 84, 88, 91, 96].forEach((n, i) =>
      tone(audio.ctx!.currentTime + 0.05 + i * 0.09, noteToHz(n), 'triangle', 0.4, 0.35, 0, audio.sfxBus),
    );
}

// стук колёс вагонетки
export function cartSound() {
  if (audio.ctx)
    for (let k = 0; k < 9; k++) hiss(audio.ctx.currentTime + k * 0.09, 3000, 0.4, 0.03, audio.sfxBus);
}

export function rewindSound() {
  if (audio.ctx)
    [900, 700, 520, 380].forEach((f, k) =>
      tone(audio.ctx!.currentTime + k * 0.08, f, 'square', 0.25, 0.09, f * 1.7, audio.sfxBus),
    );
}
