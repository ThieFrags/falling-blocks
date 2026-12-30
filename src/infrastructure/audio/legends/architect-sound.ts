/** звук Архитектора: музыка по чертежу, инструменты стройки и обрушение волнами */
import type { ArchitectBattle } from '../../../domain/mechanics/legends/architect/architect-works';
import { DEBRIS_FALL, REBUILD_MS, WORK_MS } from '../../../domain/config/modes/legend-architect';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';
import { type Swell, swell, sweep } from './instruments';
import type { LegendCue, LegendSound, LegendStep, PlayCue } from './legend-sound';

// ---------- ноты ----------

type Note = [at: number, note: number, len: number]; // место в такте и длина в шестнадцатых
interface Bar {
  bass: number;
  chord: number[]; // четыре ноты сетки снизу вверх
  tune: Note[];
}

// мелодия строкой: «место нота длина» через запятую
const bar = (bass: number, chord: number[], tune: string): Bar => ({
  bass,
  chord,
  tune: tune.split(', ').map(note => note.split(' ').map(Number) as Note),
});

// Соль минор. Бас каждый такт поднимается на ступень: дом растёт. Мотив: две ноты на месте, скачок вверх, спуск
const BUILDING: Bar[] = [
  bar(31, [55, 58, 62, 67], '0 74 3, 3 74 1, 4 79 6, 10 77 2, 12 74 4'),
  bar(33, [54, 57, 62, 66], '0 69 3, 3 69 1, 4 74 6, 10 72 2, 12 69 4'),
  bar(34, [53, 58, 62, 65], '0 70 3, 3 70 1, 4 77 6, 10 75 2, 12 74 4'),
  bar(36, [55, 60, 63, 67], '0 75 4, 4 74 2, 6 72 2, 8 79 6, 14 75 2'),
  bar(38, [55, 58, 62, 67], '0 74 3, 3 74 1, 4 82 6, 10 81 2, 12 79 4'),
  bar(39, [55, 58, 63, 67], '0 75 3, 3 75 1, 4 82 4, 8 79 4, 12 75 2, 14 74 2'),
  bar(42, [54, 60, 62, 66], '0 72 3, 3 72 1, 4 81 6, 10 79 2, 12 78 4'),
  bar(38, [54, 57, 62, 66], '0 78 2, 4 81 2, 8 74 4'),
];
// Тот же мотив, но бас ползёт по полутонам, а мелодия забирается выше
const REPLANNING: Bar[] = [
  bar(31, [55, 58, 62, 67], '0 74 2, 3 74 1, 4 79 4, 8 82 2, 10 79 2, 12 74 4'),
  bar(32, [56, 60, 63, 68], '0 75 2, 3 75 1, 4 80 4, 8 84 2, 10 80 2, 12 75 4'),
  bar(33, [54, 60, 62, 66], '0 74 2, 3 74 1, 4 81 4, 8 84 2, 10 81 2, 12 78 4'),
  bar(34, [55, 58, 63, 67], '0 75 2, 3 75 1, 4 82 4, 8 87 2, 10 82 2, 12 79 4'),
  bar(35, [55, 59, 62, 65], '0 79 2, 3 79 1, 4 83 4, 8 89 2, 10 86 2, 12 83 4'),
  bar(36, [55, 60, 63, 67], '0 79 2, 3 79 1, 4 84 4, 8 87 2, 10 84 2, 12 79 4'),
  bar(37, [55, 58, 61, 64], '0 79 2, 3 79 1, 4 85 4, 8 88 2, 10 85 2, 12 82 4'),
  bar(38, [54, 60, 62, 66], '0 81 2, 3 81 1, 4 86 2, 6 84 2, 8 81 2, 10 78 2'),
];
// На сколько шестнадцатых мелодия такта съехала с ритма. Что ушло за край, входит с другого, как столбец секции
const SHIFTS = [0, 3, 0, -2, 3, -3, 1, 0];

const GRID = [0, 1, 2, 3, 2, 1, 2, 3]; // ноты аккорда по ровной сетке
// С какого такта, считая с нуля, встаёт этаж первой фазы
const FLOORS = { hammers: 1, crane: 1, saw: 2, upperGrid: 3, upperTune: 4, piles: 4 };
const FILL_BAR = 7;
const FILL = { hits: [8, 10, 12, 13, 14, 15], from: 8 };
const LADDER = [67, 70, 74, 79, 82, 86, 91, 94]; // по ней поднимаются ряды и волны

// ---------- стройка вместо барабанов ----------

function pile(t: number, vol: number) {
  tone(t, 125, 'sine', vol, 0.2, 40);
  hiss(t, 420, vol * 0.3, 0.07, undefined, 'lowpass');
}

function hammer(t: number, vol: number) {
  tone(t, 860, 'triangle', vol, 0.06, 420);
  tone(t, 1870, 'triangle', vol * 0.35, 0.09);
  hiss(t, 1500, vol * 0.7, 0.04, undefined, 'bandpass');
}

// туда и обратно
function saw(t: number, dur: number, vol: number) {
  sweep(t, { freq: 900, end: 1700, vol, attack: dur * 0.8, len: dur * 1.7 });
  sweep(t + dur * 2, { freq: 1500, end: 750, vol: vol * 0.8, attack: dur * 0.5, len: dur * 1.7 });
}

// ровный гул кранов под сеткой: аккорд такта без резкого начала
function crane(t: number, notes: number[], dur: number, vol: number) {
  for (const note of notes.slice(0, 3))
    swell(t, { freq: noteToHz(note), type: 'triangle', vol, attack: dur * 5, len: dur * 13 });
}

function lead(t: number, note: number, len: number, vol: number) {
  tone(t, noteToHz(note), 'square', vol, len);
  tone(t, noteToHz(note - 12), 'sawtooth', vol * 0.6, len);
}

function fill({ t, i }: LegendStep) {
  const b = i % 16;
  if (!FILL.hits.includes(b)) return;
  hammer(t, 0.12 + (b - FILL.from) * 0.018);
  tone(t, 230 - (b - FILL.from) * 17, 'triangle', 0.27, 0.13, 80);
}

function building(now: LegendStep) {
  const { t, i, dur } = now,
    b = i % 16,
    at = i >> 4,
    { bass, chord, tune } = BUILDING[at],
    isFill = at === FILL_BAR && b >= FILL.from;
  if (b === 0 || b === 8) tone(t, noteToHz(bass + (b ? 12 : 0)), 'triangle', 0.24, dur * 14);
  if (at >= FLOORS.crane && b % 8 === 0) crane(t, chord, dur, 0.13);
  if (b === 0 || (b === 8 && at >= FLOORS.piles && !isFill)) pile(t, 0.26);
  for (const [from, note, len] of tune)
    if (from === b) {
      lead(t, note, len * dur * 2, 0.1);
      if (at >= FLOORS.upperTune) tone(t, noteToHz(note + 12), 'triangle', 0.045, len * dur * 1.6);
    }
  if (isFill) return fill(now);
  const note = chord[GRID[b % 8]];
  tone(t, noteToHz(note), 'triangle', b % 4 ? 0.16 : 0.2, dur * 3.2);
  if (at >= FLOORS.upperGrid && b % 2 === 0) tone(t, noteToHz(note + 12), 'square', 0.025, dur * 1.2);
  if (at >= FLOORS.hammers && (b === 4 || b === 12)) hammer(t, 0.2);
  if (at >= FLOORS.saw && b === 8) saw(t, dur, 0.13);
}

function replanning(now: LegendStep) {
  const { t, i, dur } = now,
    b = i % 16,
    at = i >> 4,
    { bass, chord, tune } = REPLANNING[at],
    isFill = at === FILL_BAR && b >= FILL.from;
  for (const [from, note, len] of tune)
    if ((from + SHIFTS[at] + 16) % 16 === b) {
      lead(t, note, len * dur * 1.9, 0.085);
      if (at >= 4) tone(t, noteToHz(note - 24), 'triangle', 0.08, len * dur * 1.6);
    }
  if (b % 8 === 0) crane(t, [bass + 12, ...chord], dur, 0.15);
  // бас и сваи не сдвигаются никогда: по ним слышно, насколько уехала мелодия
  if (b % 4 === 0) pile(t, b % 8 ? 0.22 : 0.26);
  if (b % 4 === 2 || b === 0) tone(t, noteToHz(bass + (b % 8 === 6 ? 12 : 0)), 'sawtooth', 0.17, dur * 4);
  if (isFill) return fill(now);
  // сетка по три: её акценты тоже расходятся с долями
  const isAccent = b % 3 === 0 && b < 15;
  tone(t, noteToHz(chord[(b % 3) + (at % 2)]), 'triangle', isAccent ? 0.2 : 0.11, dur * 3);
  if (isAccent) tone(t, noteToHz(chord[3] + (at % 2 ? 0 : 12)), 'square', 0.03, dur * 1.4);
  if (b === 4 || b === 12) hammer(t, 0.18);
  if (b === 14 && at % 2) hammer(t, 0.13);
  if (b === 8 || (b === 0 && at >= 4)) saw(t, dur, 0.12);
}

// Срок подходит: молоточки между долями и низкий гул опоры, на которой всё стоит
function strain({ t, i, dur, phase, tension }: LegendStep) {
  if (tension < 0.05) return;
  const b = i % 16,
    { bass } = (phase ? REPLANNING : BUILDING)[i >> 4];
  if (b % 2 === 1) hammer(t, 0.13 * tension);
  if (b % 4 === 2) tone(t, noteToHz(bass + 24), 'sawtooth', 0.17 * tension, dur * 3.5);
}

function step(now: LegendStep) {
  if (now.phase) replanning(now);
  else building(now);
  strain(now);
}

// Насколько страшен приём, если он сработает следующей укладкой
const DANGER = { scaffold: 0.2, bridge: 0.7, shift: 0.8, demolish: 1 };
const HEIGHT_SHARE = 0.4; // остальное решает чертёж

function dangerOf({ field, plan }: ArchitectBattle) {
  const top = field.blocks.findIndex(row => row.some(Boolean)),
    height = top < 0 ? 0 : 1 - top / field.height,
    threat = Math.max(
      0,
      ...plan.map(({ work, locks, notice }) => DANGER[work.kind] * (1 - (locks - 1) / notice)),
    );
  return height * HEIGHT_SHARE + threat * (1 - HEIGHT_SHARE);
}

// ---------- звуки ----------

const CHUNK_FLIGHT_MS = 420, // столько обломки летят в босса
  SECTION_STOP_SHARE = 0.72, // на этой доле приёма секция уже на месте
  STAMP_SECONDS = 1.95, // печать «Принято» при поражении
  STOMP_SECONDS = 0.26;
const seconds = (ms: number) => ms / 1000;

// те же инструменты, но в шину звуков
const beep = (t: number, freq: number, type: OscillatorType, vol: number, len: number, end?: number) =>
  tone(t, freq, type, vol, len, end, audio.sfxBus);
const puff = (t: number, freq: number, vol: number, len: number, kind: BiquadFilterType = 'lowpass') =>
  hiss(t, freq, vol, len, audio.sfxBus, kind);
const rise = (t: number, note: Swell) => swell(t, note, audio.sfxBus);
const rub = (t: number, noise: Omit<Swell, 'type'>) => sweep(t, noise, audio.sfxBus);

const knock = (t: number, freq: number, vol: number, len = 0.07) =>
  beep(t, freq, 'triangle', vol, len, freq * 0.55);
const clank = (t: number, vol: number) =>
  [410, 655, 1090].forEach((f, k) => beep(t, f, 'triangle', vol / (k + 1), 0.24 - k * 0.05));

function boom(t: number, vol: number, len: number, freq = 120) {
  beep(t, freq, 'sine', vol, len, 32);
  puff(t, 520, vol * 0.6, len * 0.7);
}

const cues = {
  draft: {
    name: 'Новый чертёж',
    play(t) {
      rub(t, { freq: 1300, end: 2300, vol: 0.16, attack: 0.12, len: 0.3 });
      [0.34, 0.46, 0.58, 0.76].forEach((d, k) => knock(t + d, 700 + k * 130, 0.09, 0.05));
    },
  },
  scaffoldWindup: {
    name: 'Леса: замах',
    play: t => [0, 0.13].forEach((d, k) => knock(t + d, 380 + k * 120, 0.24)),
  },
  scaffold: {
    name: 'Леса выезжают',
    play(t) {
      const len = seconds(WORK_MS.scaffold.act);
      // трещотка ворота: щелчки выше и выше
      for (let k = 0; k < 9; k++) knock(t + (k / 9) * len, 300 + k * 45, 0.17, 0.05);
      rub(t, { freq: 500, end: 1100, vol: 0.14, attack: len * 0.5, len });
    },
  },
  scaffoldStop: {
    name: 'Леса встали',
    play(t) {
      knock(t, 240, 0.32, 0.12);
      knock(t + 0.07, 340, 0.2);
    },
  },
  bridgeWindup: {
    name: 'Мост: замах',
    play(t) {
      const len = seconds(WORK_MS.bridge.windup);
      rise(t, { freq: 72, end: 128, type: 'sawtooth', vol: 0.24, attack: len * 0.8, len });
      for (const d of [0.05, 0.16, 0.25, 0.32]) beep(t + d, 930, 'triangle', 0.1, 0.05, 780);
    },
  },
  bridge: {
    name: 'Мост уезжает',
    play(t) {
      const len = seconds(WORK_MS.bridge.act);
      rub(t, { freq: 620, end: 1250, vol: 0.55, attack: len * 0.45, len });
      for (const f of [98, 147])
        rise(t, { freq: f, end: f * 0.8, type: 'sawtooth', vol: 0.12, attack: len * 0.4, len });
    },
  },
  bridgeStop: { name: 'Мост встал', play: t => clank(t, 0.26) },
  demolishWindup: {
    name: 'Снос: замах',
    play(t) {
      const len = seconds(WORK_MS.demolish.windup);
      // два гудка «отойди» и кувалда идёт вверх
      for (const d of [0, len * 0.42]) for (const n of [62, 68]) beep(t + d, noteToHz(n), 'square', 0.1, 0.2);
      rub(t, { freq: 260, end: 1500, vol: 0.3, attack: len * 0.92, len });
    },
  },
  demolish: {
    name: 'Снос',
    play(t) {
      boom(t, 0.42, 0.45);
      puff(t, 1100, 0.2, 0.16, 'bandpass');
      // доски разлетаются
      [0.1, 0.17, 0.27, 0.33, 0.46, 0.6].forEach((d, k) => knock(t + d, 520 - k * 55 + (k % 2) * 160, 0.15));
    },
  },
  shiftWindup: {
    name: 'Сдвиг: замах',
    play(t) {
      const len = seconds(WORK_MS.shift.windup);
      // защёлки сверху и снизу секции, потом она дрожит на рельсах
      beep(t, noteToHz(74), 'square', 0.1, 0.09);
      beep(t + 0.14, noteToHz(68), 'square', 0.1, 0.09);
      for (const f of [104, 111])
        rise(t + 0.2, { freq: f, type: 'triangle', vol: 0.2, attack: 0.3, len: len - 0.2 });
    },
  },
  shift: {
    name: 'Секция едет',
    // power: куда едет, 1 вправо и выше, -1 влево и ниже
    play(t, power) {
      const len = seconds(WORK_MS.shift.act),
        bend = power < 0 ? 3 / 4 : 4 / 3;
      rub(t, { freq: 190, end: 330, vol: 0.75, attack: len * 0.3, len });
      for (const n of [50, 56, 62])
        rise(t, {
          freq: noteToHz(n),
          end: noteToHz(n) * bend,
          type: 'sawtooth',
          vol: 0.2,
          attack: 0.08,
          len,
        });
    },
  },
  shiftStop: {
    name: 'Секция встала',
    play(t) {
      boom(t, 0.28, 0.16, 170);
      beep(t, noteToHz(68), 'square', 0.08, 0.06);
      beep(t + 0.06, noteToHz(74), 'square', 0.1, 0.12);
    },
  },
  fall: {
    name: 'Постройка сорвалась',
    play(t) {
      beep(t, 420, 'triangle', 0.13, 0.3, 130);
      puff(t, 700, 0.12, 0.15, 'bandpass');
    },
  },
  thud: {
    name: 'Обломки упали',
    // power: сколько рядов пролетели
    play(t, power) {
      const force = Math.min(1, power / 6);
      boom(t, 0.15 + force * 0.2, 0.12 + force * 0.16, 170 - force * 60);
    },
  },
  clear: {
    name: 'Ряды собраны',
    play(t, power) {
      puff(t, 1300, 0.22, 0.26);
      LADDER.slice(0, 1 + Math.min(4, power)).forEach((n, k) =>
        beep(t + 0.03 + k * 0.05, noteToHz(n), 'triangle', 0.2, 0.22),
      );
    },
  },
  wave: {
    name: 'Волна обрушения',
    // power: какая по счёту; каждая выше, длиннее и тяжелее прошлой
    play(t, power) {
      const wave = Math.min(5, power);
      boom(t, 0.2 + wave * 0.045, 0.25 + wave * 0.08, 90 + wave * 14);
      LADDER.slice(wave - 1, wave + 2).forEach((n, k) => {
        const at = t + 0.12 + k * 0.07;
        beep(at, noteToHz(n), 'square', 0.055 + wave * 0.008, 0.3 + wave * 0.06);
        beep(at, noteToHz(n - 12), 'triangle', 0.13, 0.3 + wave * 0.06);
      });
    },
  },
  hurt: {
    name: 'Архитектору больно',
    play(t) {
      knock(t, 300, 0.3, 0.1);
      // оскорблённое «хм!»
      beep(t + 0.03, 233, 'sawtooth', 0.14, 0.1, 262);
      beep(t + 0.13, 247, 'sawtooth', 0.13, 0.2, 139);
    },
  },
  crushed: {
    name: 'Завалило своей же постройкой',
    play(t) {
      boom(t, 0.3, 0.35);
      clank(t, 0.1);
      beep(t + 0.04, 311, 'sawtooth', 0.15, 0.42, 98);
      for (let k = 1; k <= 4; k++) knock(t + k * STOMP_SECONDS, 130, 0.26, 0.09); // топает
    },
  },
  phase: {
    name: 'Перепланировка',
    play(t) {
      const len = seconds(REBUILD_MS);
      rise(t, { freq: 98, end: 49, type: 'sawtooth', vol: 0.16, attack: 0.3, len: len * 0.5 });
      boom(t + len * 0.25, 0.4, 0.8);
      // стены встают на новые места, последняя с защёлкой
      [55, 56, 61, 62, 68].forEach((n, k) => {
        const at = t + len * (0.32 + k * 0.105);
        knock(at, 260 + k * 40, 0.2);
        for (const o of [0, 12]) beep(at, noteToHz(n + o), 'square', 0.06, 0.22);
      });
      clank(t + len * 0.85, 0.24);
    },
  },
  won: {
    name: 'Победа',
    play(t) {
      boom(t, 0.4, 0.6);
      // рассыпается на листы, а его мотив звучит в мажоре
      for (let k = 0; k < 7; k++)
        rub(t + 0.4 + k * 0.33, { freq: 1700 - k * 130, end: 900, vol: 0.13, attack: 0.1, len: 0.3 });
      [74, 74, 79, 83, 86, 91].forEach((n, k) => {
        const at = t + [0.45, 0.72, 0.81, 1.17, 1.35, 1.53][k];
        beep(at, noteToHz(n), 'triangle', 0.18, 0.5);
        beep(at, noteToHz(n - 12), 'square', 0.05, 0.4);
      });
      for (const n of [55, 62, 71]) beep(t + 1.53, noteToHz(n), 'triangle', 0.09, 0.9);
    },
  },
  lost: {
    name: 'Поражение',
    play(t) {
      // чертит то, что осталось от поля, и ставит печать
      [67, 63, 62, 58, 55].forEach((n, k) => {
        beep(t + 0.1 + k * 0.32, noteToHz(n), 'square', 0.08, 0.36);
        beep(t + 0.1 + k * 0.32, noteToHz(n - 12), 'triangle', 0.2, 0.42);
      });
      boom(t + STAMP_SECONDS, 0.38, 0.4, 150);
      for (const n of [43, 50, 58]) beep(t + STAMP_SECONDS, noteToHz(n), 'sawtooth', 0.07, 0.5);
    },
  },
} satisfies Record<string, LegendCue>;

type Work = Extract<ArchitectBattle['events'][number], { kind: 'worked' }>['work'];

function playWork(work: Work, play: PlayCue<keyof typeof cues>) {
  const { kind } = work,
    { act } = WORK_MS[kind];
  play(kind, { power: kind === 'shift' ? Math.sign(work.section.dx) : 1 });
  if (kind === 'demolish') return;
  play(`${kind}Stop`, { delayMs: kind === 'shift' ? act * SECTION_STOP_SHARE : act });
}

export const architectSound: LegendSound<ArchitectBattle, keyof typeof cues> = {
  bpm: [100, 124],
  step,
  tension: dangerOf,
  cues,
  react(battle, event, play) {
    switch (event.kind) {
      case 'drafted':
        play('draft');
        return true;
      case 'windup':
        play(`${event.work.kind}Windup`);
        return true;
      case 'worked':
        playWork(event.work, play);
        return true;
      case 'fell':
        // одно падение приходит по клетке за раз, свист нужен только в начале
        if (event.ms === DEBRIS_FALL.firstMs) play('fall');
        return true;
      case 'thudded':
        play('thud', { power: event.rows });
        return true;
      case 'wave':
        // первая волна после укладки игрока это обычные ряды
        if (event.source === 'collapse' || event.wave > 1) play('wave', { power: event.wave });
        return true;
      case 'damaged':
        // от последнего удара он сразу рассыпается, это озвучит победа
        if (battle.hp > 0)
          play(event.source === 'collapse' ? 'crushed' : 'hurt', { delayMs: CHUNK_FLIGHT_MS });
        return true;
      default:
        return false;
    }
  },
};
