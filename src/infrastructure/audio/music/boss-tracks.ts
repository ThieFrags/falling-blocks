/** музыка и голоса боссов, звуки предметов */
import type { BossKey, ThrowKind, TrackKey, VoiceMood } from '../../../domain/types';
import type { Track } from './tracks';
import { boss } from '../../../domain/state/state';
import { thud } from '../sounds/effects';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';
import { jungle, wave } from './tracks';

// Музыка боссов. Функция получает время, номер шестнадцатой (0–127), её длину и злится ли босс.

// Гад из табакерки: цирковая шарманка, которая в ярости начинает фальшивить
export const CARNIVAL = [
  69, 0, 72, 71, 69, 0, 64, 0, 68, 0, 71, 69, 68, 0, 64, 0, 69, 0, 72, 76, 75, 0, 76, 0, 77, 76, 74, 72, 71,
  0, 0, 0, 72, 0, 76, 74, 72, 0, 69, 0, 71, 0, 74, 72, 71, 0, 68, 0, 69, 72, 71, 74, 72, 76, 74, 77, 76, 0,
  68, 0, 69, 0, 0, 0,
];
export function circus(t: number, i: number, dur: number, rage: boolean) {
  const b = i % 8,
    low = [45, 40, 45, 40, 41, 40, 38, 45][(i >> 4) % 8],
    off = rage ? 1 + Math.sin(i * 0.9) * 0.018 : 1;
  if (b === 0) tone(t, noteToHz(low) * off, 'triangle', 1, 0.24);
  if (b === 4) {
    for (const n of [12, 15, 19]) tone(t, noteToHz(low + n) * off, 'square', 0.09, 0.09);
    hiss(t, 6000, 0.14, 0.05);
  }
  const n = CARNIVAL[(i >> 1) % 64];
  if (i % 2 === 0 && n) {
    tone(t, noteToHz(n) * off, 'square', 0.13, dur * 2.2);
    tone(t, noteToHz(n + 12) * off * 1.006, 'triangle', 0.16, dur * 1.8);
  }
  if (rage && i % 16 === 12) tone(t, 1300, 'sine', 0.1, dur * 4, 700);
}

// Баобабыч: джунгли, тяжёлые шаги и перекличка обезьян
export function tribe(t: number, i: number, dur: number, rage: boolean) {
  jungle(t, i, dur);
  const b = i % 16;
  if ([0, 3, 6, 8, 12].includes(b)) tone(t, 78, 'sine', 0.6, 0.24, 38);
  if (rage && b % 2 === 0) tone(t, 240 - (b % 4) * 30, 'triangle', 0.22, 0.08, 120);
  if (i % 64 >= 56 && i % 2 === 0) tone(t, i % 4 ? 620 : 430, 'triangle', 0.2, 0.12, i % 4 ? 880 : 380);
}

// Капитан Спрут: шанти на гармошке, палуба качается
export const SHANTY = [
  64, 0, 64, 67, 71, 0, 71, 0, 69, 67, 66, 67, 64, 0, 59, 0, 64, 0, 64, 67, 71, 0, 74, 0, 72, 71, 69, 67, 71,
  0, 0, 0, 76, 0, 74, 72, 71, 0, 67, 0, 69, 0, 72, 71, 69, 0, 66, 0, 67, 0, 66, 64, 63, 0, 66, 0, 64, 0, 64,
  0, 64, 0, 0, 0,
];
export function shanty(t: number, i: number, dur: number, rage: boolean) {
  const b = i % 8,
    low = [40, 40, 45, 47, 40, 43, 47, 40][(i >> 4) % 8];
  if (b === 0) tone(t, noteToHz(low), 'triangle', 1, 0.28);
  if (b === 4 || (rage && b === 6)) hiss(t, 1300, 0.4, 0.1); // топот по палубе
  const n = SHANTY[(i >> 1) % 64];
  if (i % 2 === 0 && n)
    for (const d of [0.994, 1.006]) tone(t, noteToHz(n) * d, 'sawtooth', 0.115, dur * 2.6);
  if (i % 32 === 0) wave(t, dur * 28);
}

// Гранит Кристаллыч: молот по наковальне, гул и звон кристаллов
export function anvil(t: number, i: number, dur: number, rage: boolean) {
  const b = i % 16;
  if (b === 0 || b === 10) {
    tone(t, 68, 'sine', 1.3, 0.35, 32);
    hiss(t, 500, 0.6, 0.2, undefined, 'lowpass');
  }
  if (b === 4 || b === 12 || (rage && b === 14))
    for (const f of [1180, 1777, 2630]) tone(t, f, 'triangle', 0.13, 0.35);
  if (b === 0) tone(t, noteToHz([33, 33, 36, 32][(i >> 4) % 4]), 'sawtooth', 0.14, dur * 13);
  const n = [81, 0, 88, 84, 0, 91, 0, 86][(i >> 1) % 8];
  if (i % 2 === 0 && n && i % 64 >= 32) tone(t, noteToHz(n), 'sine', 0.13, 0.5);
}

// DJ Вольт: перед каждым дропом музыка обрывается скретчем
export function drop(t: number, i: number, dur: number, rage: boolean) {
  const b = i % 16,
    build = i % 64 >= 56;
  if (build) {
    if (i % 64 === 56) scratch(t);
    if (i % 64 >= 60) hiss(t, 2500, 0.3, 0.05);
    return;
  }
  if (b % 4 === 0) {
    tone(t, 170, 'sine', 1.2, 0.17, 42);
    tone(t, 1000, 'triangle', 0.2, 0.03, 240);
  }
  if (b === 4 || b === 12) hiss(t, 1600, 0.45, 0.13);
  if (b % 4 === 2) hiss(t, 7500, 0.2, 0.06);
  const low = [33, 33, 36, 31][(i >> 4) % 4];
  if (b % 4 !== 0) tone(t, noteToHz(low + (b % 4 === 2 ? 12 : 0)), 'sawtooth', 0.17, dur * 0.9);
  if ([0, 3, 6, 10, 13].includes(b))
    for (const n of [0, 3, 7]) tone(t, noteToHz(low + 36 + n), 'square', 0.045, dur * 1.4);
  if (rage) tone(t, noteToHz(low + 48 + [0, 7, 12, 15][i % 4]), 'square', 0.035, dur * 0.8);
}
export function scratch(t: number, bus?: AudioNode) {
  for (let k = 0; k < 4; k++)
    tone(t + k * 0.07, k % 2 ? 300 : 1100, 'sawtooth', 0.22, 0.07, k % 2 ? 1200 : 250, bus);
}

// Король Черепан: орган, хор и военный барабан
export const REQUIEM = [
  [45, 52, 57, 60],
  [41, 53, 57, 60],
  [38, 50, 57, 65],
  [40, 52, 56, 64],
];
export function throne(t: number, i: number, dur: number, rage: boolean) {
  const b = i % 16,
    chord = REQUIEM[(i >> 4) % 4];
  if (b === 0)
    for (const n of chord) for (const o of [0, 12]) tone(t, noteToHz(n + o), 'square', 0.045, dur * 15);
  const n = chord[[3, 2, 1, 2][(i >> 1) % 4]] + 12 + (i % 64 >= 32 ? 12 : 0);
  if (i % 2 === 0) tone(t, noteToHz(n), 'square', 0.06, dur * 1.7);
  if (b === 0 || b === 8 || (rage && b % 4 === 0)) tone(t, 120, 'sine', 1.1, 0.2, 36);
  if ([4, 6, 7, 12, 14].includes(b)) hiss(t, 1800, 0.28, 0.07);
  if (rage) tone(t, noteToHz(chord[0]), 'sawtooth', 0.12, dur * 0.8);
}

// Бабиздюля: бонго, маракасы и придурковатая дудка
export const MONKEY_TUNE = [
  76, 0, 79, 76, 0, 74, 72, 0, 74, 76, 0, 72, 69, 0, 0, 0, 76, 0, 79, 81, 0, 79, 76, 0, 77, 76, 74, 0, 72, 0,
  0, 0, 69, 0, 72, 74, 0, 72, 69, 0, 72, 74, 0, 76, 79, 0, 0, 0, 81, 0, 79, 76, 0, 74, 76, 0, 72, 0, 71, 0,
  72, 0, 84, 0,
];
export function bongos(t: number, i: number, dur: number, rage: boolean) {
  const b = i % 16;
  if ([0, 3, 4, 7, 10, 12, 14].includes(b))
    tone(t, b % 4 === 0 ? 210 : 330, 'triangle', 0.6, 0.1, b % 4 === 0 ? 120 : 240);
  if (b === 0 || b === 8) tone(t, 90, 'sine', 0.8, 0.2, 45);
  hiss(t, 6500, b % 4 === 2 ? 0.2 : 0.06, 0.04);
  const n = MONKEY_TUNE[(i >> 1) % 64];
  if (i % 2 === 0 && n)
    tone(t, noteToHz(n), 'square', 0.12, dur * 1.5, noteToHz(n) * (i % 8 === 0 ? 1.04 : 1));
  if (b % 8 === 4)
    for (const k of [48, 52, 55]) tone(t, noteToHz(k + (i % 64 >= 32 ? 5 : 0)), 'triangle', 0.16, dur * 2);
  if (i % 64 >= 58 && i % 2 === 0) tone(t, i % 4 ? 900 : 640, 'square', 0.12, 0.1, i % 4 ? 1200 : 520);
  if (rage && b % 2 === 0) tone(t, 420, 'triangle', 0.3, 0.05, 300);
}

export const BOSS_TRACKS: Partial<Record<TrackKey, Track>> = {
  bongos: [132, bongos],
  circus: [138, circus],
  tribe: [116, tribe],
  shanty: [126, shanty],
  anvil: [100, anvil],
  drop: [128, drop],
  throne: [132, throne],
};

// голоса: замах, бросок, боль и смех
type Voice = (
  delay: number,
  from: number,
  type: OscillatorType,
  vol: number,
  len: number,
  to?: number,
) => void;
export const BOSS_VOICES: Record<BossKey, Record<VoiceMood, (v: Voice) => void>> = {
  clown: {
    windup: (v: Voice) => [0, 1, 2, 3, 4, 5].forEach(k => v(k * 0.11, 900 + k * 120, 'square', 0.12, 0.03)), // заводит шкатулку
    throw: (v: Voice) => (v(0, 300, 'sine', 0.6, 0.35, 1400), v(0.3, 520, 'square', 0.25, 0.12, 360)),
    hurt: (v: Voice) => (v(0, 430, 'square', 0.35, 0.12, 300), v(0.15, 430, 'square', 0.35, 0.2, 240)), // клаксон
    laugh: (v: Voice) =>
      [0, 1, 2, 3, 4, 5, 6].forEach(k => v(k * 0.12, 760 - k * 55, 'square', 0.22, 0.09, 560 - k * 50)),
  },
  tree: {
    windup: (v: Voice) => v(0, 70, 'sawtooth', 0.35, 0.7, 120), // скрип ствола
    throw: (v: Voice) => (v(0, 500, 'triangle', 0.5, 0.12, 900), v(0.12, 900, 'triangle', 0.4, 0.15, 500)),
    hurt: (v: Voice) => (v(0, 320, 'triangle', 0.8, 0.07, 200), v(0.09, 240, 'triangle', 0.8, 0.09, 140)),
    laugh: (v: Voice) => [0, 1, 2, 3].forEach(k => v(k * 0.2, 130 - k * 8, 'sawtooth', 0.4, 0.15, 85)),
  },
  monkey: {
    windup: (v: Voice) =>
      [0, 1, 2, 3].forEach(k => v(k * 0.17, 420 + k * 70, 'square', 0.2, 0.12, 560 + k * 90)), // «у-у-у»
    throw: (v: Voice) => (v(0, 700, 'square', 0.3, 0.12, 1250), v(0.14, 1200, 'square', 0.25, 0.16, 640)),
    hurt: (v: Voice) => [0, 1, 2].forEach(k => v(k * 0.08, 1150 - k * 90, 'square', 0.28, 0.07, 800)),
    laugh: (v: Voice) =>
      [0, 1, 2, 3, 4, 5].forEach(k =>
        v(k * 0.13, k % 2 ? 520 : 820, 'square', 0.26, 0.1, k % 2 ? 440 : 1050),
      ),
  },
  octopus: {
    windup: (v: Voice) =>
      [0, 1, 2, 3, 4].forEach(k => v(k * 0.12, 260 + k * 90, 'sine', 0.4, 0.09, 520 + k * 120)), // бульканье
    throw: (v: Voice) => v(0, 700, 'sine', 0.5, 0.3, 160),
    hurt: (v: Voice) => (v(0, 380, 'sine', 0.7, 0.2, 130), v(0.1, 900, 'sine', 0.25, 0.08, 1500)),
    laugh: (v: Voice) =>
      [0, 1, 2, 3].forEach(k => v(k * 0.17, 210, 'sawtooth', 0.3, 0.13, 150 + (k % 2) * 60)),
  },
  golem: {
    windup: (v: Voice) => [0, 1, 2].forEach(k => v(k * 0.22, 90, 'triangle', 0.9, 0.18, 45)),
    throw: (v: Voice) => v(0, 140, 'sawtooth', 0.5, 0.3, 40),
    hurt: (v: Voice) => (v(0, 1500, 'triangle', 0.4, 0.05, 700), v(0.02, 160, 'triangle', 0.9, 0.2, 50)),
    laugh: (v: Voice) => [0, 1, 2].forEach(k => v(k * 0.28, 75, 'sawtooth', 0.6, 0.22, 48)),
  },
  robot: {
    windup: (v: Voice) =>
      [0, 1, 2, 3, 4, 5, 6, 7].forEach(k => v(k * 0.09, 300 * 1.14 ** k, 'square', 0.16, 0.07)), // нарастание
    throw: (v: Voice) =>
      [0, 1, 2, 3].forEach(k => v(k * 0.06, k % 2 ? 300 : 1100, 'sawtooth', 0.3, 0.06, k % 2 ? 1200 : 250)),
    hurt: (v: Voice) =>
      [0, 1, 2, 3].forEach(k => v(k * 0.05, [1400, 300, 900, 200][k], 'square', 0.25, 0.05)),
    laugh: (v: Voice) => [0, 1, 2, 3, 4].forEach(k => v(k * 0.11, k % 2 ? 440 : 660, 'square', 0.22, 0.08)),
  },
  king: {
    windup: (v: Voice) =>
      [57, 60, 63, 66].forEach(n => v(0, 440 * 2 ** ((n - 69) / 12), 'square', 0.13, 0.75)), // зловещий аккорд
    throw: (v: Voice) => v(0, 220, 'sawtooth', 0.5, 0.35, 60),
    hurt: (v: Voice) => [0, 1, 2].forEach(k => v(k * 0.05, 1200 - k * 260, 'triangle', 0.45, 0.06)), // стук костей
    laugh: (v: Voice) => [0, 1, 2, 3, 4].forEach(k => v(k * 0.19, 170 - k * 12, 'sawtooth', 0.45, 0.15, 100)),
  },
};

export function bossVoice(mood: VoiceMood) {
  if (!audio.ctx || !boss.key) return;
  const t = audio.ctx.currentTime;
  BOSS_VOICES[boss.key][mood]((delay, from, type, vol, len, to = 0) =>
    tone(t + delay, from, type, vol, len, to, audio.sfxBus),
  );
}

export function deflectSound() {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  tone(t, 500, 'square', 0.4, 0.12, 1700, audio.sfxBus);
  hiss(t, 3500, 0.5, 0.08, audio.sfxBus);
}

// у предметов свои звуки приземления
export const ITEM_SOUNDS: Partial<Record<ThrowKind, (v: Voice) => void>> = {
  slipper: (v: Voice) => (v(0, 1700, 'square', 0.5, 0.05, 500), v(0.02, 190, 'triangle', 1, 0.18, 70)), // шлепок
  pineapple: (v: Voice) => [0, 1, 2].forEach(k => v(k * 0.09, 380 - k * 60, 'triangle', 0.7, 0.09, 160)),
  bongo: (v: Voice) =>
    [0, 1, 2, 3, 4].forEach(k => v(k * 0.1, k % 2 ? 330 : 210, 'triangle', 0.8, 0.09, k % 2 ? 240 : 120)),
  ball: (v: Voice) => [0, 1, 2, 3].forEach(k => v(k * 0.13, 300 + k * 60, 'sine', 0.7, 0.1, 620 + k * 60)),
  cake: (v: Voice) => v(0, 260, 'sine', 0.9, 0.22, 60),
  gift: (v: Voice) =>
    [72, 76, 79, 84].forEach((n, k) => v(k * 0.07, 440 * 2 ** ((n - 69) / 12), 'triangle', 0.4, 0.15)),
  banana: (v: Voice) => v(0, 500, 'sine', 0.6, 0.5, 1500),
  hive: (v: Voice) => [0, 1, 2, 3, 4, 5].forEach(k => v(k * 0.1, 190 + (k % 2) * 25, 'sawtooth', 0.25, 0.1)),
  puffer: (v: Voice) => v(0, 180, 'sine', 0.8, 0.4, 700),
  ink: (v: Voice) => v(0, 700, 'sine', 0.8, 0.35, 90),
  crystal: (v: Voice) =>
    [88, 91, 96].forEach((n, k) => v(k * 0.05, 440 * 2 ** ((n - 69) / 12), 'triangle', 0.35, 0.4)),
  lamp: (v: Voice) => v(0, 900, 'triangle', 0.5, 0.6, 60),
  vinyl: (v: Voice) =>
    [0, 1, 2, 3, 4, 5].forEach(k =>
      v(k * 0.07, k % 2 ? 300 : 1100, 'sawtooth', 0.35, 0.07, k % 2 ? 1200 : 250),
    ),
  disco: (v: Voice) => [0, 1, 2, 3, 4, 5].forEach(k => v(k * 0.05, 700 + k * 170, 'square', 0.18, 0.06)),
  mic: (v: Voice) => v(0, 1800, 'sawtooth', 0.3, 0.6, 2600), // свист микрофона
  bomb: (v: Voice) => [0, 1, 2, 3].forEach(k => v(k * 0.14, 1500, 'square', 0.22, 0.04)),
  lock: (v: Voice) => (v(0, 1300, 'square', 0.3, 0.04), v(0.09, 800, 'square', 0.35, 0.06)),
};
export function itemSound(kind: ThrowKind) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime,
    play = ITEM_SOUNDS[kind];
  if (play)
    play((delay, from, type, vol, len, to = 0) => tone(t + delay, from, type, vol, len, to, audio.sfxBus));
  else thud();
}

export function winSound() {
  if (!audio.ctx) return;
  [60, 64, 67, 72, 76, 79, 84].forEach((n, k) =>
    tone(audio.ctx!.currentTime + 0.35 + k * 0.1, noteToHz(n), 'square', 0.28, 0.35, 0, audio.sfxBus),
  );
}
