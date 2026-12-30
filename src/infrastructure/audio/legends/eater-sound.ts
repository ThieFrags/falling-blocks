/** Пожиратель фигур: туба вразвалку, чмоканье и икота; звуки еды, отрыжки и ловушки */
import { EATER, EATER_MS } from '../../../domain/config/modes/legend-eater';
import { type EaterBattle, eaterMs, isLastBite } from '../../../domain/mechanics/legends/eater/eater-state';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';
import { swell, sweep } from './instruments';
import type { LegendCue, LegendSound, LegendStep } from './legend-sound';

// ---------- ноты ----------
// root и fifth ведёт туба, stab это «па» после её «ум»
const CHORDS = {
  Dm: { root: 38, fifth: 33, stab: [57, 62, 65] },
  Gm: { root: 43, fifth: 38, stab: [55, 58, 62] },
  A7: { root: 33, fifth: 40, stab: [55, 61, 64] },
  Bb7: { root: 34, fifth: 41, stab: [56, 62, 65] },
  Eb7: { root: 39, fifth: 34, stab: [55, 58, 61] },
  E7: { root: 40, fifth: 34, stab: [56, 62, 64] }, // с пониженной квинтой: самый кислый аккорд
};
const HARMONY: (keyof typeof CHORDS)[][] = [
  ['Dm', 'Dm', 'A7', 'Dm', 'Gm', 'Dm', 'Bb7', 'A7'],
  ['Dm', 'Dm', 'Eb7', 'Dm', 'Gm', 'Eb7', 'E7', 'A7'],
  ['Dm', 'Dm', 'Bb7', 'A7', 'Gm', 'Eb7', 'Bb7', 'A7'],
];

// Строка это такт. Общий мотив: два шага вверх и подкрадывание полутоном к квинте (62, 65, 68–69).
// Минус: на этой ноте он икает
const MELODIES = [
  // «Заказ»: переваливается с ноги на ногу
  [
    [62, 0, 0, 65, 0, 0, 68, 69, 0, 0, 0, 0, 65, 0, 62, 0],
    [62, 0, 0, 65, 0, 0, 68, 69, 0, 0, 72, 0, 69, 0, 0, 0],
    [73, 0, 0, 76, 0, 0, 75, 76, 0, 0, 0, 0, 73, 0, 69, 0],
    [74, 0, 0, 69, 0, 0, 65, 0, 62, 0, 0, 0, 0, 0, 0, 0],
    [67, 0, 0, 70, 0, 0, 73, 74, 0, 0, 0, 0, 70, 0, 67, 0],
    [65, 0, 0, 69, 0, 0, 73, 74, 0, 0, 77, 0, 74, 0, 69, 0],
    [70, 0, 74, 0, 77, 0, 80, 0, 77, 0, 74, 0, 70, 0, 0, 0],
    [69, 0, 0, 73, 0, 0, 76, 0, 0, 79, 0, 0, 0, 0, 0, 0],
  ],
  // «Несварение»: тот же мотив спотыкается на шестнадцатую и обрывается икотой
  [
    [62, 0, 0, 65, 0, 0, 68, 69, 0, 0, -69, 0, 0, 65, 0, 62],
    [0, 62, 0, 0, 65, 0, 0, 68, 69, 0, 0, -74, 0, 0, 0, 0],
    [63, 0, 0, 67, 0, 0, 69, 70, 0, 0, -70, 0, 0, 67, 0, 63],
    [62, 0, -74, 0, 0, 0, 65, 0, 62, 0, 0, 0, 0, 0, 0, 0],
    [67, 0, 0, 70, 0, 0, 73, 74, 0, 0, -74, 0, 0, 70, 0, 67],
    [0, 67, 0, 0, 70, 0, 0, 72, 73, 0, 0, -75, 0, 0, 0, 0],
    [70, 0, 0, 68, 0, 0, 64, 0, 0, 62, 0, 0, 64, 0, 68, 0],
    [69, 0, 0, 73, 0, -76, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  ],
  // «Последний кусок»: мотив октавой выше, без пауз, и лезет вверх
  [
    [74, 0, 77, 0, 80, 81, 0, 77, 74, 0, 77, 0, 80, 81, 0, 0],
    [74, 0, 77, 0, 80, 81, 0, 84, 81, 0, 77, 81, 77, 0, 74, 0],
    [74, 0, 77, 0, 79, 80, 0, 77, 74, 0, 77, 0, 79, 80, 0, 0],
    [73, 0, 76, 0, 78, 79, 0, 76, 73, 0, 69, 0, 73, 0, 76, 0],
    [79, 0, 82, 0, 85, 86, 0, 82, 79, 0, 82, 0, 85, 86, 0, 0],
    [79, 0, 82, 0, 84, 85, 0, 82, 79, 0, 75, 0, 79, 0, 82, 0],
    [74, 77, 80, 77, 74, 77, 80, 82, 80, 77, 74, 77, 80, 0, 82, 0],
    [81, 0, 0, 79, 0, 0, 76, 0, 73, 0, 76, 79, 0, 0, 0, 0],
  ],
].map(bars => bars.flat());

const LIMP = [[0, 7, 10], [1, 7, 12], [0, 6, 11], [0, 5], [0, 7, 10], [1, 7, 12], [0, 6, 11], [0]]; // шаги тубы
const TURNAROUND = [45, 43, 40, 37]; // туба скатывается обратно к ре
const SWING = [0.34, 0.34, 0]; // на столько шестнадцатой опаздывает каждая вторая
const MAX_HELD = 4;

// ---------- инструменты ----------
interface Gargle {
  from: number;
  to: number;
  count: number;
  gap: number; // секунд между пузырями
  vol: number;
  bend?: number; // меньше 1: хрип, больше 1: бульканье
  type?: OscillatorType;
}
// частые толчки вместо ровной ноты: отрыжка, бурчание, кашель
function gargle(
  t: number,
  { from, to, count, gap, vol, bend = 0.75, type = 'sawtooth' }: Gargle,
  bus: AudioNode = audio.sfxBus,
) {
  for (let k = 0; k < count; k++) {
    const share = k / count,
      f = from * (to / from) ** share * (k % 2 ? 1.14 : 1);
    tone(t + k * gap, f, type, vol * (0.55 + 0.45 * Math.sin(Math.PI * share)), gap * 1.7, f * bend, bus);
  }
}

function smack(t: number, vol: number, bus: AudioNode = audio.musicBus) {
  tone(t, 380, 'sine', vol, 0.055, 1300, bus);
  hiss(t + 0.03, 1500, vol * 0.7, 0.035, bus, 'bandpass');
}
function crunch(t: number, vol: number, bus: AudioNode = audio.musicBus) {
  hiss(t, 900, vol, 0.07, bus, 'bandpass');
  hiss(t + 0.035, 1900, vol * 0.6, 0.05, bus, 'bandpass');
}
const thump = (t: number, vol: number, bus: AudioNode = audio.musicBus) =>
  tone(t, 105, 'sine', vol, 0.17, 42, bus);

function tuba(t: number, note: number, len: number, vol: number, bus?: AudioNode) {
  const freq = noteToHz(note);
  swell(t, { freq, type: 'triangle', vol, attack: 0.025, len }, bus);
  swell(t, { freq, type: 'sawtooth', vol: vol * 0.22, attack: 0.04, len: len * 0.8 }, bus); // слышно и в ноутбуке
}
const stab = (t: number, notes: number[], len: number, vol: number) =>
  notes.forEach(n => tone(t, noteToHz(n), 'triangle', vol, len));

// ---------- музыка ----------
function sing({ t, i, dur, phase }: LegendStep) {
  const melody = MELODIES[phase],
    note = Math.abs(melody[i]);
  if (!note) return;
  const next = melody.findIndex((n, k) => k > i && n),
    held = Math.min(MAX_HELD, (next < 0 ? melody.length : next) - i),
    len = dur * held * 1.5, // затухает быстро, поэтому с запасом
    hz = noteToHz(note);
  if (melody[i] < 0) {
    tone(t, hz, 'square', 0.11, 0.1, hz * 2);
    hiss(t + 0.07, 1300, 0.1, 0.03, undefined, 'bandpass');
    return;
  }
  tone(t, hz, 'square', phase === 2 ? 0.09 : 0.115, len);
  tone(t, phase === 2 ? hz / 2 : hz * 2, 'triangle', 0.13, len);
}

function waddle({ t, i, dur }: LegendStep, { root, fifth, stab: notes }: Chord) {
  const b = i % 16,
    isSecondHalf = i >= 64,
    isFill = i >= 124;
  if (isFill) tuba(t, TURNAROUND[i - 124], dur * 2, 0.45);
  if (b === 0 || (b === 8 && !isFill)) {
    tuba(t, b ? fifth : root, dur * 9, 0.54);
    thump(t, 0.24);
  }
  if (b === 15 && !isFill) tuba(t, root + 12, dur * 2, 0.28);
  if (b === 4 || (b === 12 && !isFill)) {
    stab(t, notes, dur * 3.5, 0.085);
    smack(t, 0.15);
  }
  if (isSecondHalf && (b === 7 || b === 10)) smack(t, 0.11);
  // конец половины: облизнулся
  if (i === 58 || i === 60 || i === 61) smack(t, 0.15);
}

function indigestion({ t, i, dur }: LegendStep, { root, fifth, stab: notes }: Chord) {
  const b = i % 16,
    hits = LIMP[i >> 4],
    k = hits.indexOf(b);
  if (k >= 0) {
    tuba(t, k % 2 ? fifth : root, dur * 7, 0.54);
    thump(t, k ? 0.17 : 0.26);
  }
  if (hits.includes(b - 3)) {
    stab(t, notes, dur * 2.6, 0.085);
    smack(t, 0.14);
  }
  if (i >= 64 && b % 4 === 2) crunch(t, 0.1);
  // в дырах круга бурчит живот, а перед началом поднимается пузырь
  if (i === 57) gargle(t, { from: 70, to: 120, count: 9, gap: dur * 0.7, vol: 0.28 }, audio.musicBus);
  if (i === 119)
    gargle(t, { from: 80, to: 230, count: 11, gap: dur * 0.75, vol: 0.28, bend: 1.5 }, audio.musicBus);
}

function chase({ t, i, dur }: LegendStep, { root, fifth, stab: notes }: Chord) {
  const b = i % 16,
    beat = i % 4;
  // под конец круга всё обрывается: щёлкнул зубами и погнался снова
  if (i >= 124) {
    if (i < 126) crunch(t, 0.4);
    if (i === 124) thump(t, 0.5);
    else tuba(t, TURNAROUND[i - 124], dur * 2, 0.4);
    return;
  }
  if (beat !== 1) tuba(t, b === 12 || b === 14 ? fifth : root + (beat === 3 ? 12 : 0), dur * 2.6, 0.42);
  if (beat === 0) thump(t, 0.38);
  if (beat === 2) {
    stab(t, notes, dur * 1.2, 0.075);
    crunch(t, 0.2);
  }
  if (i >= 64 && beat === 3) smack(t, 0.12);
  if (i % 64 === 60) sweep(t, { freq: 500, end: 1800, vol: 0.2, attack: dur * 3, len: dur * 4 });
}

type Chord = (typeof CHORDS)[keyof typeof CHORDS];
const GROOVES = [waddle, indigestion, chase];

function step(now: LegendStep) {
  const { i, dur, phase, tension: hunger } = now,
    late = { ...now, t: now.t + (i % 2 ? dur * SWING[phase] : 0) };
  sing(late);
  GROOVES[phase](late, CHORDS[HARMONY[phase][i >> 4]]);
  // колотит лапами от нетерпения, как на картинке; сильные доли оставляет тубе
  if (hunger > 0 && i % 2 === 0 && i % 8) {
    tone(late.t, i % 4 ? 185 : 245, 'triangle', 0.23 * hunger, 0.09, 95);
    if (i % 4) hiss(late.t, 1100, 0.18 * hunger, 0.05, undefined, 'bandpass');
  }
}

// голод: насколько близко срыв заказа; наросты и кусок, который вот-вот вылетит, добавляют
function tension(battle: EaterBattle) {
  const { order, meals, body } = battle,
    { moves } = isLastBite(battle) ? EATER.last.order : EATER.order,
    hunger = order ? (moves - order.left) / Math.max(1, moves - 1) : 0;
  return (
    hunger * 0.65 +
    (body.growths.length / EATER.maxGrowths) * 0.2 +
    (meals.some(meal => meal.left <= 1) ? 0.15 : 0)
  );
}

// ---------- звуки ----------
const cues = {
  order: {
    name: 'Требует фигуру',
    play(t) {
      // «Э-э, дай!»: рык и вопрос вверх
      gargle(t, { from: 95, to: 150, count: 6, gap: 0.035, vol: 0.22 });
      tone(t + 0.22, noteToHz(57), 'square', 0.2, 0.15, noteToHz(58), audio.sfxBus);
      tone(t + 0.36, noteToHz(62), 'square', 0.22, 0.32, noteToHz(69), audio.sfxBus);
    },
  },
  starved: {
    name: 'До пасти не добраться',
    play(t) {
      gargle(t, { from: 210, to: 95, count: 9, gap: 0.05, vol: 0.14, type: 'triangle' });
      smack(t + 0.5, 0.2, audio.sfxBus);
    },
  },
  slurp: {
    name: 'Втягивает фигуру',
    play(t) {
      sweep(t, { freq: 400, end: 2400, vol: 0.5, attack: 0.15, len: 0.24 }, audio.sfxBus);
      swell(t, { freq: 150, end: 620, type: 'triangle', vol: 0.18, attack: 0.15, len: 0.24 }, audio.sfxBus);
    },
  },
  chomp: {
    name: 'Клацнул зубами',
    play(t, power) {
      crunch(t, 0.65 * power, audio.sfxBus);
      tone(t, 210, 'triangle', 0.3 * power, 0.08, 75, audio.sfxBus);
    },
  },
  gulp: {
    name: 'Проглотил',
    play(t) {
      tone(t, 330, 'sine', 0.3, 0.14, 105, audio.sfxBus);
      tone(t + 0.13, 120, 'sine', 0.36, 0.13, 260, audio.sfxBus);
    },
  },
  yuck: {
    name: 'Не то! Морщится',
    play(t) {
      gargle(t, { from: 260, to: 120, count: 9, gap: 0.04, vol: 0.2 });
      tone(t + 0.1, noteToHz(56), 'square', 0.1, 0.3, noteToHz(51), audio.sfxBus);
    },
  },
  grew: {
    name: 'Вырос нарост',
    play(t) {
      tone(t, 130, 'triangle', 0.32, 0.22, 390, audio.sfxBus);
      smack(t + 0.2, 0.22, audio.sfxBus);
    },
  },
  budPopped: {
    name: 'Почка лопнула',
    play: t => smack(t, 0.32, audio.sfxBus),
  },
  shed: {
    name: 'Наросты отвалились',
    play(t, power) {
      for (let k = 0; k <= power; k++) {
        tone(t + k * 0.09, 520 - k * 70, 'triangle', 0.22, 0.09, 170, audio.sfxBus);
        thump(t + 0.32 + k * 0.08, 0.2, audio.sfxBus);
      }
    },
  },
  stomp: {
    name: 'Злится: сейчас укусит',
    play(t) {
      // только низ, без хруста: это предупреждение
      for (let k = 0; k < 4; k++) thump(t + k * 0.055, 0.28 + k * 0.05, audio.sfxBus);
      gargle(t, { from: 80, to: 135, count: 7, gap: 0.036, vol: 0.16 });
    },
  },
  windup: {
    name: 'Надул щёки: сейчас плюнет',
    play: t => sweep(t, { freq: 350, end: 1300, vol: 0.85, attack: 0.13, len: 0.2 }, audio.sfxBus),
  },
  spit: {
    name: 'Плевок',
    play(t) {
      hiss(t, 1700, 0.5, 0.09, audio.sfxBus, 'bandpass');
      tone(t, 620, 'triangle', 0.34, 0.16, 130, audio.sfxBus);
    },
  },
  plop: {
    name: 'Куски упали на поле',
    play(t, power) {
      for (let k = 0; k < Math.min(4, power); k++)
        tone(t + k * 0.035, 190 - k * 18, 'triangle', 0.2, 0.08, 75, audio.sfxBus);
    },
  },
  rumble: {
    name: 'Живот бурлит: сейчас рыгнёт',
    play: t => gargle(t, { from: 90, to: 240, count: 7, gap: 0.03, vol: 0.3, bend: 1.5, type: 'triangle' }),
  },
  burp: {
    name: 'Отрыжка',
    play(t) {
      gargle(t, { from: 125, to: 68, count: 13, gap: 0.028, vol: 0.42 });
      hiss(t, 700, 0.3, 0.25, audio.sfxBus, 'lowpass');
    },
  },
  trap: {
    name: 'Попался в ловушку',
    play(t) {
      // четыре метки защёлкнулись, и он сдавленно сипит
      [50, 57, 62, 69].forEach((n, k) => {
        tone(t + k * 0.045, noteToHz(n), 'square', 0.18, 0.2, 0, audio.sfxBus);
        hiss(t + k * 0.045, 1400, 0.25, 0.04, audio.sfxBus, 'bandpass');
      });
      gargle(t + 0.2, { from: 280, to: 420, count: 9, gap: 0.04, vol: 0.22 });
    },
  },
  freed: {
    name: 'Вырвался',
    play(t) {
      tone(t, 150, 'triangle', 0.34, 0.2, 520, audio.sfxBus);
      for (let k = 0; k < 3; k++) crunch(t + k * 0.06, 0.36, audio.sfxBus);
    },
  },
  leap: {
    name: 'Прыжок',
    play: t => tone(t, 120, 'triangle', 0.34, 0.26, 560, audio.sfxBus),
  },
  land: {
    name: 'Тяжело приземлился',
    play(t) {
      tone(t, 120, 'sine', 0.48, 0.24, 36, audio.sfxBus);
      hiss(t, 600, 0.3, 0.12, audio.sfxBus, 'lowpass');
    },
  },
  stayed: {
    name: 'Прыгать некуда',
    play(t) {
      tuba(t, 45, 0.18, 0.3, audio.sfxBus);
      tuba(t + 0.17, 39, 0.28, 0.32, audio.sfxBus);
    },
  },
  healed: {
    name: 'Чужая фигура впрок: лечится',
    play(t) {
      [62, 66, 69, 74].forEach((n, k) =>
        swell(
          t + k * 0.1,
          { freq: noteToHz(n), type: 'triangle', vol: 0.2, attack: 0.04, len: 0.3 },
          audio.sfxBus,
        ),
      );
      smack(t + 0.5, 0.25, audio.sfxBus);
    },
  },
  hurt: {
    name: 'Подавился',
    play(t, power) {
      for (const [k, at] of [0, 0.13].entries()) {
        hiss(t + at, 950, 0.34 * power, 0.07, audio.sfxBus, 'bandpass');
        tone(t + at, 300 - k * 50, 'sawtooth', 0.2 * power, 0.12, 110, audio.sfxBus);
      }
      tone(t, 130, 'sine', 0.36 * power, 0.2, 45, audio.sfxBus);
    },
  },
  phase: {
    name: 'Начало несварения',
    play(t) {
      // раздувается, на 45% вспышка, дальше мутит
      const len = EATER_MS.transform / 1000;
      swell(
        t,
        { freq: 65, end: 190, type: 'sawtooth', vol: 0.2, attack: len * 0.42, len: len * 0.5 },
        audio.sfxBus,
      );
      gargle(t + 0.1, { from: 80, to: 210, count: 13, gap: 0.045, vol: 0.13, bend: 1.4, type: 'triangle' });
      tone(t + len * 0.45, 170, 'sine', 0.5, 0.6, 34, audio.sfxBus);
      gargle(t + len * 0.5, { from: 170, to: 60, count: 15, gap: 0.042, vol: 0.2 });
    },
  },
  rip: {
    name: 'Шов треснул',
    play(t, power) {
      for (let k = 0; k < 6; k++)
        hiss(t + k * 0.022, 700 + k * 260, 0.8 * power, 0.04, audio.sfxBus, 'bandpass');
      tone(t, 190, 'sawtooth', 0.2 * power, 0.14, 85, audio.sfxBus);
    },
  },
  roar: {
    name: 'Последний кусок: голодный рёв',
    play(t) {
      tone(t, 150, 'sine', 0.42, 0.5, 34, audio.sfxBus);
      hiss(t, 1000, 0.32, 0.3, audio.sfxBus, 'lowpass');
      gargle(t + 0.22, { from: 95, to: 190, count: 16, gap: 0.036, vol: 0.26 });
    },
  },
  swelling: {
    name: 'Сейчас лопнет',
    play(t) {
      for (let k = 0; k < 6; k++)
        tone(t + k * 0.15, 110 * 1.22 ** k, 'triangle', 0.2 + k * 0.015, 0.14, 150 * 1.22 ** k, audio.sfxBus);
    },
  },
  won: {
    name: 'Победа: лопнул',
    play(t) {
      hiss(t, 1600, 0.45, 0.2, audio.sfxBus, 'lowpass');
      tone(t, 210, 'sine', 0.34, 0.35, 38, audio.sfxBus);
      gargle(t + 0.12, { from: 420, to: 90, count: 14, gap: 0.03, vol: 0.12 }); // сдувается
      // его же мотив, но в мажоре
      [62, 66, 69, 74, 78, 81].forEach((n, k) =>
        tone(t + 0.62 + k * 0.11, noteToHz(n), 'triangle', 0.27, k === 5 ? 0.7 : 0.24, 0, audio.sfxBus),
      );
      [38, 45, 38].forEach((n, k) => tuba(t + 0.62 + k * 0.33, n, 0.35, 0.26, audio.sfxBus));
    },
  },
  lost: {
    name: 'Поражение: съел всё',
    play(t) {
      for (let k = 0; k < 9; k++) crunch(t + 0.2 + k * 0.18, 0.38, audio.sfxBus);
      [50, 53, 56, 57].forEach((n, k) =>
        tone(t + 0.35 + k * 0.36, noteToHz(n), 'square', 0.13, 0.5, 0, audio.sfxBus),
      );
      [38, 34, 40, 33].forEach((n, k) => tuba(t + 0.35 + k * 0.36, n, 0.4, 0.3, audio.sfxBus));
      gargle(t + 2.05, { from: 115, to: 58, count: 19, gap: 0.03, vol: 0.26 }); // сытая отрыжка
    },
  },
} satisfies Record<string, LegendCue>;

// Доли и длительности того, чего бой не ждёт, повторяют картинку: app/canvas/legends/eater/eater-stage
const BURST_MS = 1045,
  SPLIT_BURST_MS = 1250;
const AFTER_HEAL_MS = 420; // в последней стадии сначала звучит лечение
const MAX_CHOMPS = 6; // прогрызает много блоков: чаще хруст сливается в шум

type EaterSound = LegendSound<EaterBattle, keyof typeof cues>;

const react: EaterSound['react'] = (battle, event, play) => {
  const at = (act: keyof typeof EATER_MS, share: number) => ({ delayMs: eaterMs(battle, act) * share }),
    isLast = isLastBite(battle);
  switch (event.kind) {
    case 'ordered':
      play('order');
      return true;
    case 'swallowed':
      play('slurp');
      play('chomp', at('swallow', 0.28));
      // в последней стадии глотает не жуя
      if (!isLast) for (const share of [0.45, 0.58]) play('chomp', { ...at('swallow', share), power: 0.6 });
      play('gulp', at('swallow', isLast ? 0.45 : 0.75));
      return true;
    case 'budded':
      play('yuck', { delayMs: isLast ? AFTER_HEAL_MS : 0 });
      return true;
    case 'shed':
      play('shed', { power: event.cells.length });
      return true;
    case 'bitten':
      play('stomp');
      for (const share of [0.52, 0.76]) if (event.blocks.length) play('chomp', at('bite', share));
      return true;
    case 'spat':
      if (!event.blocks.length) return true;
      play('windup');
      play('spit', at('spit', 0.3));
      play('plop', { ...at('spit', 0.97), power: event.blocks.length });
      return true;
    case 'burped':
      play('rumble');
      play('burp', at('burp', 0.33));
      play('plop', { ...at('burp', 0.97), power: event.parts.length });
      return true;
    case 'gnawed': {
      const count = Math.min(MAX_CHOMPS, event.blocks.length);
      for (let k = 0; k < count; k++) play('chomp', { ...at('gnaw', 0.2 + (0.6 * k) / count), power: 0.6 });
      return true;
    }
    case 'snacked':
      play('chomp', { power: 0.5 });
      play('gulp', { delayMs: 90 });
      return true;
    case 'trapped':
      play('trap');
      return true;
    case 'jumped':
      play('leap', at('jump', 0.22));
      play('land', at('jump', 0.78));
      return true;
    case 'stayed':
    case 'starved':
    case 'grew':
    case 'budPopped':
    case 'freed':
    case 'healed':
      play(event.kind);
      return true;
    case 'damaged':
      play('hurt', { power: event.source === 'rows' ? 0.45 : 1 });
      return true;
    case 'phase':
      if (!isLast) play('phase');
      else {
        for (const share of [0.2, 0.36]) play('rip', at('unravel', share));
        play('roar', at('unravel', 0.52));
      }
      return true;
    case 'won': {
      const burst = isLast ? SPLIT_BURST_MS : BURST_MS;
      if (isLast) for (const share of [0.3, 0.55, 0.8]) play('rip', { delayMs: burst * share });
      else play('swelling');
      play('won', { delayMs: burst });
      return true;
    }
    default:
      return false;
  }
};

export const eaterSound: EaterSound = {
  bpm: [92, 104, 136],
  breathMs: 1900, // рёв третьей фазы успевает закончиться
  step,
  tension,
  cues,
  react,
};
