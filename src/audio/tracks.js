/** мелодии паков */
import { tone, hiss, noteToHz } from './synth';
import { audio } from '../core/state';

// Треки: функция получает время, номер шестнадцатой (0–127) и её длину.

// классика: 8-битная мелодия, Am F C G по половине такта
export const RETRO_BASS = [45, 45, 41, 41, 48, 48, 43, 43];

// Am F C G, по половине такта
export const RETRO_LEAD = [
  69, 0, 72, 76, 0, 74, 72, 0, 69, 0, 65, 69, 0, 72, 69, 0, 67, 0, 72, 76, 0, 79, 76, 0, 74, 0, 71, 67, 0, 71,
  74, 76,
];

export function retro(t, step, dur) {
  const i = step % 64,
    b = i % 16;
  if (b % 4 === 0) tone(t, 150, 'sine', 0.9, 0.16, 45); // бочка
  if (b === 4 || b === 12) hiss(t, 1500, 0.4, 0.14); // малый
  if (b % 2 === 0) hiss(t, 7000, b % 4 === 2 ? 0.22 : 0.09, 0.04); // хэт
  if (b % 4 === 2 || b === 11) tone(t, noteToHz(RETRO_BASS[i >> 3]), 'sawtooth', 0.18, dur * 1.8);
  if (i % 2 === 0 && RETRO_LEAD[i / 2]) tone(t, noteToHz(RETRO_LEAD[i / 2]), 'square', 0.07, dur * 1.8);
}

// джунгли: барабаны, шейкер, маримба и птицы
export const MARIMBA = [
  69, 0, 0, 72, 0, 74, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0, 69, 0, 72, 0, 0, 67, 0, 69, 0, 0, 64, 0, 67, 0, 0, 0,
  76, 0, 0, 79, 0, 76, 0, 74, 0, 0, 72, 0, 74, 0, 76, 0, 81, 0, 79, 0, 0, 76, 0, 74, 72, 0, 0, 67, 69, 0, 0,
  0,
];

export function chirp(t, f) {
  for (let k = 0; k < 3; k++) tone(t + k * 0.09, f, 'sine', 0.09, 0.07, f * 1.5);
}

export function jungle(t, i, dur) {
  const b = i % 16;
  if (b === 0 || b === 6 || b === 10) tone(t, 110, 'sine', 0.8, 0.28, 55); // большой барабан
  if (b === 3 || b === 8 || b === 14) tone(t, 190, 'sine', 0.45, 0.18, 110); // конга
  if (b === 11 || b === 13) tone(t, 280, 'triangle', 0.3, 0.12, 180);
  hiss(t, 5000, b % 4 === 2 ? 0.16 : 0.05, 0.05); // шейкер
  if (b === 4 || b === 12) tone(t, 900, 'triangle', 0.22, 0.05, 700); // деревянная коробочка
  const n = MARIMBA[i % 64];
  if (n) {
    tone(t, noteToHz(n), 'sine', 0.3, 0.35);
    tone(t, noteToHz(n) * 4, 'sine', 0.05, 0.07);
  }
  if (b === 0 && (i >> 4) % 2 === 0) tone(t, noteToHz((i >> 5) % 2 ? 41 : 45), 'triangle', 0.22, dur * 24); // низкий гул
  if (i % 64 === 30) chirp(t, 2200);
  if (i % 128 === 94) chirp(t, 3100);
}

// океан: волны, колокольчики и мягкий бас
export const BELLS = [
  74, 0, 0, 0, 77, 0, 81, 0, 0, 0, 79, 0, 0, 0, 0, 0, 76, 0, 0, 0, 72, 0, 76, 0, 0, 0, 74, 0, 0, 0, 0, 0,
];

export function wave(t, len) {
  const n = audio.ctx.createBufferSource(),
    f = audio.ctx.createBiquadFilter(),
    g = audio.ctx.createGain();
  n.buffer = audio.noise;
  n.loop = true;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(300, t);
  f.frequency.linearRampToValueAtTime(1100, t + len * 0.45);
  f.frequency.linearRampToValueAtTime(250, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.22, t + len * 0.45);
  g.gain.linearRampToValueAtTime(0, t + len);
  n.connect(f);
  f.connect(g);
  g.connect(audio.musicBus);
  n.start(t);
  n.stop(t + len);
}

export function sea(t, i, dur) {
  if (i % 32 === 0) wave(t, dur * 30);
  const n = BELLS[i % 32];
  if (n && i % 64 < 56) {
    tone(t, noteToHz(n), 'sine', 0.22, 1.1);
    tone(t, noteToHz(n + 12), 'sine', 0.05, 0.6);
  }
  if (i % 16 === 0) tone(t, noteToHz([38, 41, 36, 38][(i >> 4) % 4]), 'sine', 0.45, dur * 14);
  if (i % 8 === 4) tone(t, noteToHz(62), 'triangle', 0.08, 0.4);
}

// пещера: редкие тёплые аккорды, капли и стук кирки
export const CHORDS = [
  [48, 55, 64],
  [45, 52, 60],
  [41, 48, 57],
  [43, 50, 59],
];

export const PLINK = [
  76, 0, 0, 0, 0, 0, 79, 0, 0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 74, 0, 0, 0, 0, 0, 0, 0, 0, 0, 67, 0, 0, 0,
];

export function mine(t, i, dur) {
  if (i % 32 === 0)
    CHORDS[(i >> 5) % 4].forEach((n, k) => tone(t + k * 0.06, noteToHz(n), 'triangle', 0.2, dur * 30));
  const n = PLINK[(i + (i >= 64 ? 8 : 0)) % 32];
  if (n) tone(t, noteToHz(n), 'sine', 0.2, 0.9);
  if (i % 16 === 8) {
    tone(t, 1800, 'triangle', 0.12, 0.03);
    tone(t + dur, 1500, 'triangle', 0.08, 0.03);
  }
  if (i % 64 === 45) tone(t, 1200, 'sine', 0.14, 0.18, 600);
}

// босс: бочка, быстрые хэты и злой бас
export const RIFF = [40, 40, 52, 40, 41, 40, 52, 43, 40, 40, 52, 40, 46, 45, 43, 41];

export function fury(t, i, dur) {
  const b = i % 16;
  if (b % 4 === 0 || b === 14) tone(t, 160, 'sine', 1, 0.15, 40);
  if (b === 4 || b === 12) {
    hiss(t, 1200, 0.55, 0.16);
    tone(t, 220, 'triangle', 0.3, 0.08, 120);
  }
  hiss(t, 8000, b % 2 ? 0.07 : 0.16, 0.03);
  tone(t, noteToHz(RIFF[b]), 'sawtooth', 0.16, dur * 0.9);
  if (b === 0 && i % 64 >= 32) for (const n of [64, 65, 71]) tone(t, noteToHz(n), 'square', 0.05, dur * 6);
  if (i % 128 >= 96 && b % 2 === 0) tone(t, noteToHz(76 + [0, 1, 5, 7][(b >> 1) % 4]), 'square', 0.06, dur);
}

// темп (уд/мин) и функция; у ритм-пака своя музыка, см. features/rhythm
export const TRACKS = {
  retro: [124, retro],
  jungle: [108, jungle],
  sea: [84, sea],
  mine: [72, mine],
  boss: [150, fury],
};

// звук одного удара: всё громкое попадает ровно в кружок, между ударами только тихие тарелки
export function playHit(t, q, info) {
  const { sec, j, bar, m, pos, dur, cycle } = info,
    up = [0, 2, -2, 3][cycle % 4],
    root = sec.root[bar] + up,
    len = dur * q;
  tone(t, 190, 'sine', 1.3, 0.17, 45); // бочка
  tone(t, 1100, 'triangle', 0.35, 0.035, 240); // щелчок, чтобы удар было слышно и на телефоне
  if (pos === 1 || pos === 3) hiss(t, 1600, 0.55, 0.13); // хлопок
  if (m === 0) hiss(t, 5200, 0.4, 0.6); // тарелка: началась новая часть
  tone(t, noteToHz(root + 12), 'sawtooth', 0.14, Math.min(len, q) * 0.8);
  if (dur >= 1) hiss(t + len / 2, 8000, 0.07, 0.03);
  if (sec.lead) {
    const note = sec.lead[(bar * sec.pat.length + j) % sec.lead.length] + up;
    tone(t, noteToHz(note), sec.wave, sec.wave === 'triangle' ? 0.2 : 0.08, len * 0.75);
    if (cycle) tone(t, noteToHz(note + 12), 'square', 0.035, len * 0.4);
  }
}
