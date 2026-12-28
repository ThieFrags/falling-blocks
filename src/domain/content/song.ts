/** песня ритм-паков */
// Песня из шести частей по 4 такта. Всё считается в долях от начала песни: доля 0 это первый удар.
// pat: расстояния между ударами в долях, в сумме всегда 4 (такт).
// chords: бас такта и лад. lead: ноты мелодии, по одной на удар.
export type Mode = 'min' | 'maj';
export type LeadVoice = 'square' | 'triangle' | 'sawtooth';

export interface Section {
  name: string;
  pat: number[];
  chords: [root: number, mode: Mode][];
  voice: LeadVoice;
  lead: number[][] | null;
}

export const SONG: Section[] = [
  {
    name: 'Ровный бит',
    pat: [1, 1, 1, 1],
    chords: [
      [33, 'min'],
      [33, 'min'],
      [29, 'maj'],
      [31, 'maj'],
    ],
    voice: 'square',
    lead: null,
  },
  {
    name: 'Мелодия',
    pat: [1, 1, 1, 1],
    chords: [
      [33, 'min'],
      [29, 'maj'],
      [36, 'maj'],
      [31, 'maj'],
    ],
    voice: 'square',
    lead: [
      [69, 72, 76, 74],
      [77, 76, 72, 69],
      [67, 72, 76, 79],
      [79, 74, 71, 74],
    ],
  },
  {
    name: 'Галоп',
    pat: [1, 1, 0.5, 0.5, 1],
    chords: [
      [38, 'min'],
      [34, 'maj'],
      [29, 'maj'],
      [36, 'maj'],
    ],
    voice: 'triangle',
    lead: [
      [74, 77, 81, 79, 77],
      [74, 77, 82, 81, 77],
      [72, 77, 81, 79, 77],
      [72, 76, 79, 76, 72],
    ],
  },
  {
    name: 'Синкопа',
    pat: [1.5, 0.5, 1, 1],
    chords: [
      [28, 'min'],
      [36, 'maj'],
      [31, 'maj'],
      [38, 'maj'],
    ],
    voice: 'sawtooth',
    lead: [
      [76, 79, 83, 79],
      [76, 79, 84, 79],
      [74, 79, 83, 86],
      [81, 78, 74, 78],
    ],
  },
  {
    name: 'Тресильо',
    pat: [1.5, 1.5, 1],
    chords: [
      [33, 'min'],
      [31, 'maj'],
      [29, 'maj'],
      [28, 'maj'],
    ],
    voice: 'square',
    lead: [
      [81, 76, 72],
      [79, 74, 71],
      [77, 72, 69],
      [76, 80, 83],
    ],
  },
  {
    name: 'Дробь',
    pat: [1, 0.5, 0.5, 1, 0.5, 0.5],
    chords: [
      [33, 'min'],
      [36, 'maj'],
      [38, 'min'],
      [28, 'maj'],
    ],
    voice: 'square',
    lead: [
      [81, 79, 76, 72, 74, 76],
      [79, 76, 72, 76, 79, 84],
      [77, 74, 77, 81, 79, 77],
      [76, 80, 83, 80, 76, 71],
    ],
  },
];

export const BARS = 4,
  BEATS = 4; // тактов в части и долей в такте

// каждый новый круг песни звучит в другой тональности
const KEYS = [0, 2, -2, 3];

// что играет в такте с номером bar от начала песни
export function barInfo(bar: number) {
  const part = Math.floor(bar / BARS);
  const index = part % SONG.length;
  const cycle = Math.floor(part / SONG.length);
  const section = SONG[index];
  const [root, mode] = section.chords[bar % BARS];
  return {
    section,
    index,
    cycle,
    bar: bar % BARS,
    root: root + KEYS[cycle % KEYS.length],
    mode,
    up: KEYS[cycle % KEYS.length],
  };
}

// доли такта, на которые приходятся удары: [1.5, 1.5, 1] → [0, 1.5, 3]
export const hitsOf = (section: Section) =>
  section.pat.map((_, i) => section.pat.slice(0, i).reduce((a, b) => a + b, 0));

// удары песни в промежутке (from, to]; до начала песни их нет
export function hitsBetween(from: number, to: number) {
  const list: number[] = [];
  for (let bar = Math.max(0, Math.floor(from / BEATS)); bar * BEATS <= to; bar++)
    for (const hit of hitsOf(barInfo(bar).section)) {
      const at = bar * BEATS + hit;
      if (at > from && at <= to) list.push(at);
    }
  return list;
}
