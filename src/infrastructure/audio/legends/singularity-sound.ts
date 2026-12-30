/** звук Сингулярности: мотив из четырёх нот, по одной на грань куба, и каждую стадию он звучит плотнее */
import { type Direction, quarterOf } from '../../../domain/arena/direction';
import { blocksWhere } from '../../../domain/arena/field';
import { SINGULARITY } from '../../../domain/config/modes/legend-singularity';
import type {
  SingularityBattle,
  Threat,
} from '../../../domain/mechanics/legends/singularity/singularity-state';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';
import { sweep, swell } from './instruments';
import type { LegendCue, LegendSound, PlayCue } from './legend-sound';

const { ms, warnMoves } = SINGULARITY;

// ---------- музыка ----------
type Chord = [root: number, third: 3 | 4];
const Dm: Chord = [38, 3],
  Bb: Chord = [34, 4],
  C: Chord = [36, 4],
  Gm: Chord = [31, 3],
  A: Chord = [33, 4],
  Ab: Chord = [32, 4],
  Eb: Chord = [39, 4];

// По аккорду на такт. Вращение поднимается по малым терциям, четыре шага и есть полный оборот, а потом
// раскручивается вниз
const HARMONY: Chord[][] = [
  [Dm, Dm, Bb, Bb, Gm, Gm, A, A],
  [Dm, Bb, Gm, A, Dm, Bb, Eb, A],
  [Dm, Ab, Gm, A, Dm, Eb, Bb, A],
  [Dm, [41, 3], [44, 3], [47, 3], Dm, [35, 3], [32, 3], A],
  [Dm, Bb, C, A, Dm, Bb, Eb, A],
];

// Сам мотив: тоника, квинта, терция через октаву и повисшая нона. Терцию в подкладке не держим: спорила бы с ноной
const motifOf = ([root, third]: Chord) => [0, 7, 12 + third, 14].map(up => root + 24 + up);

interface Bar {
  t: number;
  b: number; // шестнадцатая в такте
  bar: number;
  dur: number;
  chord: Chord;
  motif: number[];
}

const backwards = (notes: number[]) => [...notes].reverse();
const bassOf = ([root]: Chord) => (root > 38 ? root - 12 : root);
const heart = (t: number, vol: number) => tone(t, 92, 'sine', vol * 0.5, 0.28, 40);
const crunch = (t: number, vol: number) => hiss(t, 1500, vol, 0.13, undefined, 'bandpass');

function bell(t: number, n: number, vol: number, len: number) {
  tone(t, noteToHz(n), 'sine', vol, len);
  tone(t, noteToHz(n + 12), 'triangle', vol * 0.2, len * 0.5);
}

// Вступает мягко: резкие начала сложились бы с ударом сердца в щелчок
function soft(t: number, n: number, type: OscillatorType, vol: number, len: number) {
  swell(t, { freq: noteToHz(n), type, vol, attack: 0.03, len });
}

// нота с хрипотцой: две чуть расстроенные пилы
function horn(t: number, n: number, vol: number, len: number) {
  for (const d of [-0.07, 0.07]) soft(t, n + d, 'sawtooth', vol, len);
}

function drone(t: number, chord: Chord, vol: number, len: number, type: OscillatorType = 'triangle') {
  for (const up of [12, 19])
    swell(t, { freq: noteToHz(bassOf(chord) + up), type, vol, attack: len * 0.35, len });
}

// Притяжение: пустота, редкий пульс, на две доли по ноте
function playVoid({ t, b, bar, dur, chord, motif }: Bar) {
  const i = (bar % 2) * 16 + b;
  if (i === 0) drone(t, chord, 0.23, dur * 36);
  if (b === 0 || b === 3) heart(t, b ? 0.3 : 0.55);
  if (bar >= 4 && b === 8) soft(t, bassOf(chord) + 12, 'triangle', 0.32, dur * 10);
  if (i % 8 === 0) bell(t, motif[i / 8], 0.3, 2);
  if (i % 8 === 3) bell(t, motif[(i - 3) / 8], 0.09, 0.9); // отзвук из глубины
  if (bar >= 4 && i === 28) bell(t, motif[1] + 12, 0.2, 1.1);
  if (bar === 7 && b === 6) sweep(t, { freq: 200, end: 1100, vol: 0.28, attack: dur * 9, len: dur * 10 });
  if (bar === 7 && (b === 11 || b === 14)) heart(t, 0.4);
}

// Вдох: такт набирает воздух, такт выдыхает. Со второй половины мотив разворачивается, как обход сторон
function playBreath({ t, b, bar, dur, chord, motif }: Bar) {
  if (b === 0) {
    drone(t, chord, 0.24, dur * 17);
    const isIn = bar % 2 === 0;
    sweep(t, {
      freq: isIn ? 260 : 1000,
      end: isIn ? 1000 : 220,
      vol: 0.3,
      attack: dur * (isIn ? 14 : 2),
      len: dur * 16,
    });
  }
  if (b === 0 || b === 3 || b === 8) heart(t, b === 3 ? 0.3 : 0.5);
  if ([0, 6, 10].includes(b)) soft(t, bassOf(chord) + 12, 'triangle', 0.36, dur * 7);
  const order = bar < 4 ? motif : backwards(motif);
  if (b % 4 === 0) bell(t, order[b / 4], 0.28, 1);
  if (bar >= 4 && b % 4 === 2) bell(t, motif[1], 0.11, 0.3);
  if (bar % 4 === 3 && b >= 12) crunch(t, 0.1 + (b - 12) * 0.05);
}

// Голод: мотив вперемешку, обкусанный, бас жуёт. В конце каждой половины всё проваливается в глотку
const GNAW = [1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0],
  BITES = [0, 3, 6, 10],
  SHUFFLED = [
    [0, 1, 3, 2],
    [2, 0, 3, 1],
    [1, 2, 0, 3],
    [2, 3, 1, 0],
  ];
function playHunger({ t, b, bar, dur, chord, motif }: Bar) {
  if (bar % 4 === 3 && b >= 10) {
    if (b === 10) tone(t, noteToHz(57), 'sawtooth', 0.2, dur * 5, 40);
    if (b === 15) heart(t, 0.6);
    return;
  }
  if (b === 0 || b === 6 || b === 8) heart(t, 0.56);
  if (b === 4 || b === 12) crunch(t, 0.5);
  if (GNAW[b]) soft(t, bassOf(chord) + 12, 'sawtooth', 0.24, dur * 2.2);
  if (b === 0) drone(t, chord, 0.26, dur * (bar % 4 === 3 ? 10 : 17));
  const at = BITES.indexOf(b);
  if (at < 0) return;
  const n = motif[SHUFFLED[bar % 4][at]];
  soft(t, n, 'square', 0.17, dur * 4);
  bell(t, n, 0.1, 0.35);
  if (bar >= 4) tone(t + dur, noteToHz(n - 12), 'square', 0.07, dur * 0.9);
}

// Вращение: мотив бежит шестнадцатыми, каждый такт с соседней грани, потом в обратную сторону
const TUMBLE = [0, 3, 6, 10, 12];
function playSpin({ t, b, bar, dur, chord, motif }: Bar) {
  const isBack = bar >= 4,
    k = (b + bar) % 4;
  bell(t, motif[isBack ? 3 - k : k], b % 4 ? 0.16 : 0.2, dur * 1.6);
  if (b === 0) drone(t, chord, 0.23, dur * 17);
  if (TUMBLE.includes(b)) {
    heart(t, 0.45);
    horn(t, bassOf(chord) + 12, 0.13, dur * 4);
  }
  if (b === 4 || b === 12) crunch(t, 0.5);
  if (b % 2 === 0) hiss(t, 5000, 0.07, 0.04);
  const at = [0, 6, 12].indexOf(b),
    line = isBack ? [31, 24, 19] : [19, 24, 31];
  // последняя нота короче: в следующем такте другой аккорд
  if (at >= 0) horn(t, chord[0] + line[at], 0.125, dur * (b === 12 ? 4.5 : 9));
  if (bar === 7 && b >= 8) tone(t, 260 - (b - 8) * 20, 'triangle', 0.35, 0.16, 70);
}

// Горизонт: всё сразу. Ровная бочка, трубы ведут мотив, со второй половины он рвётся вперёд доли
function playHorizon({ t, b, bar, dur, chord, motif }: Bar) {
  const low = bassOf(chord);
  if (b === 0) drone(t, chord, 0.17, dur * 17, 'sawtooth');
  if (bar % 4 === 0 && b === 0) hiss(t, 1800, 0.3, 0.9, undefined, 'bandpass');
  if (b % 4 === 0) heart(t, 0.48);
  if (b === 4 || b === 12) crunch(t, 0.6);
  if (b % 4 === 2) hiss(t, 5000, 0.12, 0.05);
  if (b % 2 === 0) soft(t, low + (b % 4 ? 12 : 0), 'sawtooth', 0.32, dur * 3.6);
  soft(t, low + 24 + [0, 7, 12, 7][b % 4], 'triangle', 0.18, dur * 2);
  const at = (bar < 4 ? [0, 4, 8, 12] : BITES).indexOf(b);
  if (at >= 0) {
    horn(t, motif[at], 0.21, dur * 8);
    bell(t, motif[at] + 12, 0.1, 0.4);
  }
  if (bar >= 4 && b === 13) horn(t, motif[1] + 12, 0.16, dur * 5);
  if (bar % 4 === 3 && b >= 12) crunch(t, 0.25 + (b - 12) * 0.08);
}

const STAGES = [playVoid, playBreath, playHunger, playSpin, playHorizon];

// Угроза близко: на каждую восьмую стучит тоника, у самого удара ещё и сухой счёт шестнадцатыми
function playDanger({ t, b, dur, chord }: Bar, tension: number) {
  if (b % 2 === 0) soft(t, bassOf(chord) + 24, 'triangle', 0.18 * tension, dur * 1.6);
  if (tension > 0.6 && b % 4) hiss(t, 2600, 0.13 * tension, 0.03, undefined, 'bandpass');
}

const THREAT_TENSION = [1, 0.8, 0.5, 0.4, 0.3], // по числу фигур до удара
  EDGE_CELLS = 3,
  EDGE_CROWD = 14; // столько блоков у края уже мешают войти

function tensionOf({ threat, rescue, field }: SingularityBattle) {
  if (rescue) return 1;
  const crowd = blocksWhere(
    field,
    (_, x, y) => Math.min(x, y, field.width - 1 - x, field.height - 1 - y) < EDGE_CELLS,
  ).length;
  return Math.max(threat ? (THREAT_TENSION[threat.left] ?? 0.3) : 0, 0.7 * Math.min(1, crowd / EDGE_CROWD));
}

// ---------- звуки ----------
// Эти доли держит картинка: canvas/legends/singularity/scene и pose
const SHIFT_MS = ms.phase * 0.45, // из куба идёт волна
  GROW_PUSH_MS = ms.grow * 0.7,
  COUGH_MS = ms.choke * 0.45,
  THUD_MS = ms.inhale * 0.62,
  SWALLOW_MS = ms.gulp * 0.7,
  LOCK_MS = ms.spin * 0.8,
  WON_FALL_MS = 3400 * 0.66,
  WON_BLAST_MS = 3400 * 0.75;
// куб гибнет, когда доиграет добивший его удар
const WON_WAIT_MS: Record<string, number> = { shell: 690, face: 230, eye: 570 };
const CHARGE_DELAY_MS = 250; // заряд слышно после удара, который его дал

const MOTIF = motifOf(Dm); // у каждой грани своя нота
const BACK = backwards(MOTIF);

function note(t: number, n: number, type: OscillatorType, vol: number, len: number, slideTo?: number) {
  tone(t, noteToHz(n), type, vol, len, slideTo && noteToHz(slideTo), audio.sfxBus);
}
function row(t: number, notes: number[], gap: number, type: OscillatorType, vol: number, len: number) {
  notes.forEach((n, k) => note(t + k * gap, n, type, vol, len));
}
// плавные: нота и воздух едут от from к to и громче всего через attack секунд
function rise(
  t: number,
  [from, to]: number[],
  type: OscillatorType,
  vol: number,
  attack: number,
  len: number,
) {
  swell(t, { freq: noteToHz(from), end: noteToHz(to), type, vol, attack, len }, audio.sfxBus);
}
function air(t: number, [from, to]: number[], vol: number, attack: number, len: number) {
  sweep(t, { freq: from, end: to, vol, attack, len }, audio.sfxBus);
}
function boom(t: number, vol: number, len: number) {
  tone(t, 130, 'sine', vol * 0.62, len, 30, audio.sfxBus);
  tone(t, 210, 'triangle', vol * 0.25, len * 0.5, 50, audio.sfxBus); // это услышат и маленькие колонки
  hiss(t, 900, vol * 0.35, len * 0.6, audio.sfxBus, 'lowpass');
}

// У warn… power: который раз предупреждает, с каждым разом настойчивее. У ready и face это номер грани
const cues = {
  warnInhale: {
    name: 'Угроза: вдох',
    play(t, power) {
      // короткие всхлипы воздуха, каждый выше прежнего
      for (let k = 0; k < power; k++) {
        air(t + k * 0.24, [300, 1900], 0.55, 0.18, 0.22);
        rise(t + k * 0.24, [57, 69 + k * 5], 'sine', 0.2, 0.18, 0.22);
      }
    },
  },
  warnGulp: {
    name: 'Угроза: глоток',
    play(t, power) {
      // урчит в животе
      for (let k = 0; k <= power; k++) {
        note(t + k * 0.17, 45 + power * 2, 'sawtooth', 0.27, 0.16, 38);
        note(t + k * 0.17, 51 + power * 2, 'square', 0.12, 0.14, 44);
      }
    },
  },
  warnSpin: {
    name: 'Угроза: поворот',
    play(t, power) {
      // трещотка по нотам мотива, во второй раз вдвое быстрее
      const notes = [...MOTIF, ...MOTIF].slice(0, 4 * power);
      row(t, notes, 0.12 / power, 'square', 0.13, 0.06);
      row(t, notes, 0.12 / power, 'triangle', 0.18, 0.09);
    },
  },
  warnGrow: {
    name: 'Угроза: рост',
    play(t, power) {
      // колокол набирает мотив: прозвучат все четыре ноты, и куб вырастет
      boom(t, 0.25, 0.5);
      row(
        t,
        MOTIF.slice(0, power).map(n => n - 12),
        0.13,
        'triangle',
        0.24,
        0.9,
      );
    },
  },
  dropped: { name: 'Угроза снята', play: t => note(t, 62, 'sine', 0.13, 0.3, 50) },
  inhale: {
    name: 'Набирает воздух',
    play(t) {
      const len = ms.inhaleCharge / 1000;
      air(t, [180, 2200], 0.6, len * 0.9, len);
      rise(t, [33, 52], 'triangle', 0.24, len * 0.9, len);
    },
  },
  pull: {
    name: 'Притяжение',
    play(t) {
      air(t, [1300, 180], 0.5, 0.12, 0.4);
      rise(t, [55, 33], 'sine', 0.22, 0.1, 0.4);
    },
  },
  thud: { name: 'Постройка встала', play: t => boom(t, 0.42, 0.3) },
  maw: {
    name: 'Пасть раскрылась',
    play(t) {
      const len = ms.gulpCharge / 1000;
      rise(t, [32, 44], 'sawtooth', 0.26, len * 0.85, len);
      rise(t, [38, 50], 'sawtooth', 0.17, len * 0.85, len);
      air(t, [250, 800], 0.4, len * 0.8, len);
    },
  },
  suck: {
    name: 'Втягивает блоки',
    play(t) {
      air(t, [350, 1600], 0.6, 0.36, 0.42);
      rise(t, [62, 43], 'triangle', 0.22, 0.1, 0.42);
    },
  },
  gulp: {
    name: 'Проглотил',
    play(t) {
      note(t, 60, 'sine', 0.42, 0.11, 38);
      note(t + 0.09, 43, 'sine', 0.42, 0.2, 57); // «ук»
    },
  },
  heal: {
    name: 'Лечится', // тёплый минор снизу вверх: хорошо ему, а не игроку
    play: t => [50, 53, 57].forEach((n, k) => rise(t + k * 0.08, [n, n + 2], 'triangle', 0.16, 0.2, 0.55)),
  },
  choke: { name: 'Подавился', play: t => row(t, [50, 57, 51, 58, 52], 0.07, 'sawtooth', 0.3, 0.06) },
  cough: {
    name: 'Откашлялся',
    play(t) {
      boom(t, 0.48, 0.35);
      note(t, 74, 'sawtooth', 0.14, 0.4, 38);
      row(t + 0.05, [69, 74, 77], 0.05, 'triangle', 0.15, 0.25);
    },
  },
  windUp: {
    name: 'Замах',
    play(t) {
      row(t, [57, 55, 53, 52, 50, 49], 0.065, 'square', 0.14, 0.05);
      rise(t, [45, 35], 'sawtooth', 0.17, 0.35, ms.spinCharge / 1000);
    },
  },
  spin: {
    name: 'Поворот постройки',
    play(t) {
      const len = LOCK_MS / 1000;
      air(t, [260, 1500], 0.75, len / 2, len);
      rise(t, [35, 47], 'sawtooth', 0.18, len / 2, len);
      row(t, [...MOTIF, ...MOTIF.map(n => n + 12)], len / 8, 'triangle', 0.16, 0.12);
    },
  },
  grow: {
    name: 'Растёт',
    play(t) {
      const len = GROW_PUSH_MS / 1000;
      for (const n of [26, 33, 38]) rise(t, [n, n + 12], 'sawtooth', 0.12, len * 0.92, len);
      air(t, [150, 1800], 0.45, len * 0.92, len);
      row(t, MOTIF, len / 4, 'triangle', 0.16, len / 4);
    },
  },
  phase: {
    name: 'Новая фаза',
    play(t) {
      const len = SHIFT_MS / 1000;
      air(t, [200, 1500], 0.5, len * 0.9, len);
      rise(t, [38, 50], 'sawtooth', 0.16, len * 0.9, len);
    },
  },
  push: {
    name: 'Толчок изнутри',
    play(t) {
      boom(t, 0.48, 1);
      for (const n of [38, 45, 50]) note(t, n, 'sawtooth', 0.045, 0.9);
      row(t + 0.05, MOTIF, 0.09, 'triangle', 0.12, 0.6);
    },
  },
  eyeOpen: { name: 'Глаз открылся', play: t => row(t, [69, 76, 81], 0.07, 'sine', 0.12, 0.2) },
  eyeClose: { name: 'Глаз закрылся', play: t => row(t, [76, 69], 0.08, 'sine', 0.1, 0.14) },
  eyeHit: {
    name: 'Прямо в глаз',
    play(t) {
      hiss(t, 2500, 0.2, 0.08, audio.sfxBus, 'lowpass');
      note(t, 86, 'sawtooth', 0.15, 0.42, 50); // вскрик
      note(t, 81, 'square', 0.07, 0.42, 45);
      note(t, 47, 'sine', 0.22, 0.25, 28);
    },
  },
  ready: {
    name: 'Грань готова',
    play: (t, power) => row(t, [MOTIF[power - 1], MOTIF[power - 1] + 12], 0.09, 'triangle', 0.18, 0.4),
  },
  face: {
    name: 'Разряд грани',
    play(t, power) {
      const n = MOTIF[power - 1];
      note(t, n + 12, 'sawtooth', 0.17, 0.3, n - 24);
      note(t, 50, 'sine', 0.26, 0.18, 31);
      hiss(t, 1800, 0.3, 0.12, audio.sfxBus, 'bandpass');
      row(t + 0.17, [n, n + 12], 0.05, 'triangle', 0.17, 0.25);
    },
  },
  refused: { name: 'Нельзя', play: t => row(t, [45, 44], 0.09, 'square', 0.13, 0.07) },
  shellClosed: {
    name: 'Оболочка замкнута',
    play(t) {
      const len = ms.shellClosed / 1000; // свет обегает контур: мотив по четырём сторонам, всё выше
      const steps = [0, 5, 10].flatMap(up => MOTIF.map(n => n + up));
      row(t, steps, (len * 0.72) / steps.length, 'triangle', 0.18, 0.12);
      air(t, [400, 2400], 0.6, len * 0.95, len);
    },
  },
  shellBurst: {
    name: 'Взрыв оболочки',
    play(t, power) {
      const up = 2 * (power - 1); // вторая оболочка подряд звенит выше
      boom(t, 0.52, 0.9);
      hiss(t, 1400, 0.2, 0.5, audio.sfxBus, 'bandpass');
      row(t + 0.08, [62 + up, 69 + up, 74 + up, 78 + up, 81 + up], 0.05, 'triangle', 0.13, 0.6);
    },
  },
  charge: { name: 'Заряд готов', play: t => row(t, [74, 81, 86], 0.08, 'triangle', 0.17, 0.35) },
  turn: {
    name: 'Другой край',
    play(t) {
      air(t, [500, 2200], 0.5, 0.14, ms.entryTurn / 1000);
      row(t, [62, 69, 74], 0.08, 'triangle', 0.16, 0.18);
    },
  },
  rescue: {
    name: 'Вход занят, спасайся',
    play: t => row(t, [81, 75, 81, 75, 81, 75], 0.13, 'square', 0.28, 0.12),
  },
  drift: { name: 'Фигуру сносит', play: t => note(t, 57, 'sine', 0.13, 0.14, 50) },
  reverse: { name: 'Обход развернулся', play: t => row(t, BACK, 0.08, 'sine', 0.12, 0.16) },
  won: {
    name: 'Проваливается в себя',
    play(t) {
      const len = WON_FALL_MS / 1000;
      air(t, [2200, 90], 0.6, len * 0.7, len);
      for (const n of [62, 69, 77]) rise(t, [n, n - 34], 'sawtooth', 0.1, len * 0.75, len);
    },
  },
  release: {
    name: 'Победа: всё вырвалось',
    play(t) {
      boom(t, 0.52, 1.2);
      // мотив наконец разрешается: терция мажорная, а нона пришла в тонику
      row(t + 0.1, [62, 69, 78, 74, 81, 86], 0.12, 'triangle', 0.14, 0.9);
      for (const n of [50, 57, 66]) rise(t, [n, n], 'sine', 0.08, 0.5, 2.2);
    },
  },
  lost: {
    name: 'Поражение',
    play(t) {
      row(t, BACK, 0.3, 'triangle', 0.18, 0.5);
      air(t, [250, 1300], 0.45, 1.8, 1.95);
      rise(t, [45, 24], 'sawtooth', 0.13, 0.9, 1.95);
      boom(t + 1.95, 0.5, 0.7);
    },
  },
} satisfies Record<string, LegendCue>;
type CueId = keyof typeof cues;
type AnyEvent = SingularityBattle['events'][number];

// событие и ровно один звук
const SINGLE: Partial<Record<AnyEvent['kind'], CueId>> = {
  threatDropped: 'dropped',
  inhaleCharging: 'inhale',
  gulpCharging: 'maw',
  spinCharging: 'windUp',
  dischargeRefused: 'refused',
  turnRefused: 'refused',
  holdRefused: 'refused',
  eyeOpened: 'eyeOpen',
  eyeClosed: 'eyeClose',
  eyeHit: 'eyeHit',
  shellClosed: 'shellClosed',
  entryTurned: 'turn',
  rescueOpened: 'rescue',
  drifted: 'drift',
  courseReversed: 'reverse',
};
const WARN_CUES = { inhale: 'warnInhale', gulp: 'warnGulp', spin: 'warnSpin', grow: 'warnGrow' } as const;
const warnPower = ({ kind, left }: Threat) =>
  Math.max(1, (kind === 'grow' ? warnMoves.grow : warnMoves.threat) - left + 1);
const faceNumber = (dir: Direction) => quarterOf(dir) + 1;

const lastBlow = { source: '' }; // чем ударили последним: от этого зависит, когда начнётся гибель

function react(_: SingularityBattle, event: AnyEvent, play: PlayCue<CueId>) {
  const single = SINGLE[event.kind];
  if (single) {
    play(single);
    return true;
  }
  switch (event.kind) {
    case 'spawned':
      lastBlow.source = '';
      break;
    case 'damaged':
      lastBlow.source = event.source;
      break; // каждый удар по кубу звучит своим событием
    case 'phase':
      if (event.phase === SINGULARITY.phases.length - 1) break; // вместо перехода рост: grew
      play('phase');
      play('push', { delayMs: SHIFT_MS });
      break;
    case 'grew':
      play('grow');
      play('push', { delayMs: GROW_PUSH_MS });
      break;
    case 'won': {
      const wait = WON_WAIT_MS[lastBlow.source] ?? 0;
      play('won', { delayMs: wait });
      play('release', { delayMs: wait + WON_BLAST_MS });
      break;
    }
    case 'threatened':
    case 'threatTicked':
      play(WARN_CUES[event.threat.kind], { power: warnPower(event.threat) });
      break;
    case 'pulled':
      play('pull');
      if (event.reason === 'inhale') play('thud', { delayMs: THUD_MS });
      break;
    case 'gulped':
      play('suck');
      play('gulp', { delayMs: SWALLOW_MS });
      if (event.healed) play('heal', { delayMs: ms.gulp });
      break;
    case 'missSwallowed':
      play('suck', { delayMs: ms.miss * 0.25 }); // сначала фигура повисает
      play('gulp', { delayMs: ms.miss * 0.9 });
      if (event.healed) play('heal', { delayMs: ms.miss * 1.2 });
      break;
    case 'choked':
      play('choke');
      play('cough', { delayMs: COUGH_MS });
      break;
    case 'spun':
      play('spin');
      play('thud', { delayMs: LOCK_MS });
      break;
    case 'faceReady':
      play('ready', { power: faceNumber(event.dir) });
      break;
    case 'faceDischarged':
      event.faces.forEach(({ dir }, k) => play('face', { power: faceNumber(dir), delayMs: k * 60 }));
      break;
    case 'shellBurst':
      play('shellBurst', { power: event.wave });
      break;
    case 'marked':
      if (event.gained) play('charge', { delayMs: CHARGE_DELAY_MS });
      break;
    case 'rescueClosed':
      if (event.isSaved) play('turn');
      break;
    default:
      return false;
  }
  return true;
}

export const singularitySound: LegendSound<SingularityBattle, CueId> = {
  bpm: [76, 88, 100, 116, 132],
  step({ t, i, dur, phase, tension }) {
    const bar = i >> 4,
      chord = HARMONY[phase][bar],
      now: Bar = { t, b: i % 16, bar, dur, chord, motif: motifOf(chord) };
    STAGES[phase](now);
    if (tension > 0.05) playDanger(now, tension);
  },
  tension: tensionOf,
  cues,
  react,
};
