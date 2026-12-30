/** Близнецы: два живых голоса. Высокий у верхнего глаза, низкий у нижнего, а звуки мокрые, без звона и железа */
import { type Side, SIDES, middleRow, sideOfRow } from '../../../domain/arena/mechanics/split-field';
import { TWINS } from '../../../domain/config/modes/legend-twins';
import {
  TWINS_PHASE,
  type TwinsBattle,
  openEyes,
  patienceOf,
} from '../../../domain/mechanics/legends/twins/twins-battle';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';
import { swell, sweep } from './instruments';
import type { LegendCue, LegendSound, LegendStep } from './legend-sound';

const BAR = 16;

// Лад соль фригийский: полутон над тоникой звучит скользко и беспокойно. Ноты в партиях это ступени
// от корня такта: 0, 2 и 4 дают аккорд, поэтому мелодия всегда с ним сходится
const SCALE = [0, 1, 3, 5, 7, 8, 10],
  TONIC = 43;
const pitch = (root: number, degree: number) => {
  const step = root + degree;
  return TONIC + 12 * Math.floor(step / SCALE.length) + SCALE.at(step % SCALE.length)!;
};
// отражение вокруг терции: аккорд переходит сам в себя, а мелодия переворачивается
const mirror = (degree: number) => 4 - degree;

// Такт: корень и партии. Цифра начинает ноту, «-» её тянет, точка молчит. Нижний всегда поёт зеркально,
// поэтому отвечает тем же мотивом вверх ногами
interface Bar {
  root: number;
  up: string;
  down: string;
}
const REST = '................';
const upper = (root: number, up: string): Bar => ({ root, up, down: REST });
const lower = (root: number, down: string): Bar => ({ root, up: REST, down });
const duel = (root: number, up: string, down: string): Bar => ({ root, up, down });
const both = (root: number, line: string): Bar => ({ root, up: line, down: line });

const BARS: Bar[][] = [
  [
    // вопрос и ответ по такту, потом по полтакта, а к концу перебивают друг друга
    upper(0, '0-2-4--3--6---..'),
    lower(1, '0-2-4--3--6---..'),
    upper(0, '0-2-4--3-7-6-4-.'),
    lower(-3, '0-2-4--3-7-6-4-.'),
    duel(-2, '2-34--..........', '........2-34--..'),
    duel(3, '4-34-7-.........', '........4-34-7-.'),
    duel(1, '424-....647-....', '....424-....647-'),
    duel(-3, '7-6-4-2-........', '7-6-4-2-....0---'),
  ],
  [
    // один ритм на двоих, голоса расходятся и сходятся
    both(0, '0-2-4--3-2-4-7--'),
    both(-2, '4-2-4--3-2-0-2--'),
    both(3, '0-2-4--3-4-7-4--'),
    both(1, '7-4-2--3-4------'),
    both(0, '0022443-7-4-2-4-'),
    both(-2, '4422443-7-7-4-2-'),
    both(3, '0-234-234-7-674-'),
    both(-3, '7-6-4-2-0---....'),
  ],
  [
    // голос один: сначала в паузах слышно, что ответить некому, потом он не даёт вставить слово
    upper(0, '0243--..0243--..'),
    upper(0, '0243--7-6-4-2-..'),
    upper(1, '0234--..4231--..'),
    upper(-3, '7-6-4-2-0---..34'),
    upper(-2, '0243024302437-4-'),
    upper(3, '0246424704674-2-'),
    upper(1, '7-474-427-474-20'),
    upper(-3, '0-2-4-5-7-----..'),
  ],
];

const VOICE = {
  up: { octave: 24, mouth: [700, 2300], scoop: 0.93, sfx: 74 },
  down: { octave: 12, mouth: [260, 1000], scoop: 1.07, sfx: 50 },
} satisfies Record<Side, object>;
const RAGE_VOICE = { octave: 12, mouth: [600, 2600], scoop: 0.88 };

const VOL = {
  voice: [
    { up: 0.22, down: 0.28 },
    { up: 0.145, down: 0.19 },
  ],
  rageVoice: 0.21,
  bass: [0.32, 0.27, 0.21],
  heart: [0.4, 0.36, 0.48],
  pad: 0.05,
  slap: 0.3,
  drip: 0.14,
  tension: [0.22, 0.17, 0.4], // при полной опасности
};

interface Say {
  hz: number;
  end?: number;
  mouth: number[]; // закрытый рот и открытый, частоты фильтра
  scoop?: number; // с какой доли высоты голос подъезжает к ноте
  vol: number;
  len: number;
}

// Живой голос: подъезжает к ноте, открывает рот, дрожит и закрывает
function say(t: number, { hz, end = hz, mouth, scoop = 1, vol, len }: Say, bus: AudioNode = audio.musicBus) {
  const ctx = audio.ctx!,
    voice = ctx.createOscillator(),
    shiver = ctx.createOscillator(),
    depth = ctx.createGain(),
    throat = ctx.createBiquadFilter(),
    breath = ctx.createGain(),
    slide = Math.min(0.06, len / 3);
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(hz * scoop, t);
  voice.frequency.exponentialRampToValueAtTime(hz, t + slide);
  voice.frequency.exponentialRampToValueAtTime(end, t + len);
  shiver.frequency.value = 6.5;
  depth.gain.value = 18; // сотых полутона
  shiver.connect(depth).connect(voice.detune);
  throat.type = 'lowpass';
  throat.Q.value = 7;
  throat.frequency.setValueAtTime(mouth[0], t);
  throat.frequency.exponentialRampToValueAtTime(mouth[1], t + len * 0.35);
  throat.frequency.exponentialRampToValueAtTime(mouth[0], t + len);
  breath.gain.setValueAtTime(0.0001, t);
  breath.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, slide));
  breath.gain.setValueAtTime(vol, t + len * 0.6);
  breath.gain.exponentialRampToValueAtTime(0.0001, t + len);
  voice.connect(throat).connect(breath).connect(bus);
  for (const o of [voice, shiver]) {
    o.start(t);
    o.stop(t + len);
  }
}

// хлюпанье: мокрый шум уходит вниз, а внутри лопается пузырь
function squelch(t: number, hz: number, vol: number, len: number, bus: AudioNode = audio.sfxBus) {
  sweep(t, { freq: hz * 5, end: hz * 1.6, vol: vol * 1.4, attack: len * 0.15, len }, bus);
  tone(t + len * 0.2, hz * 0.8, 'sine', vol, len * 0.7, hz * 1.9, bus);
}

const heartbeat = (t: number, vol: number, bus?: AudioNode) => {
  tone(t, 98, 'sine', vol, 0.2, 44, bus);
  tone(t, 190, 'triangle', vol * 0.25, 0.06, 90, bus);
};

function sing(
  { t, i, dur }: LegendStep,
  bar: Bar,
  side: Side,
  voice: Omit<Say, 'hz' | 'len'>,
  octave: number,
) {
  const line = bar[side],
    at = i % BAR,
    degree = Number(line[at]);
  if (Number.isNaN(degree)) return;
  const steps = 1 + /^-*/.exec(line.slice(at + 1))![0].length,
    note = pitch(bar.root, side === 'up' ? degree : mirror(degree));
  say(t, { ...voice, hz: noteToHz(note + octave), len: dur * (steps + 0.1) });
}

const chordOf = ({ root }: Bar) => [0, 2, 4].map(degree => noteToHz(pitch(root, degree) + 12));

// спор: хромающее сердце, редкие капли и щипки под каждой репликой
function argue(step: LegendStep, bar: Bar) {
  const { t, i, dur, tension: danger } = step,
    b = i % BAR,
    isBreak = i >= 120;
  for (const side of SIDES)
    sing(step, bar, side, { ...VOICE[side], vol: VOL.voice[0][side] }, VOICE[side].octave);
  if (b === 0 || b === 3) heartbeat(t, VOL.heart[0] * (b ? 0.6 : 1));
  if (isBreak) return;
  if (b === 0 || b === 6 || b === 10)
    tone(t, noteToHz(pitch(bar.root, b === 6 ? 4 : 0)), 'triangle', VOL.bass[0], dur * 3.4);
  if (b === 4 || b === 12) for (const hz of chordOf(bar)) tone(t, hz, 'triangle', 0.1, dur * 2.5);
  if (i % 32 === 14 || i % 32 === 23) tone(t, i % 32 === 14 ? 620 : 430, 'sine', VOL.drip, 0.09, 1050);
  // нетерпение: кто-то барабанит всё чаще
  if (danger && b % 2) tone(t, noteToHz(pitch(bar.root, 4) + 12), 'triangle', VOL.tension[0] * danger, 0.15);
}

// хором: ровный шаг, общий хор на каждый такт, хлопок веками на слабую долю
function agree(step: LegendStep, bar: Bar) {
  const { t, i, dur, tension: danger } = step,
    b = i % BAR,
    isBreak = i >= 124;
  for (const side of SIDES)
    sing(step, bar, side, { ...VOICE[side], vol: VOL.voice[1][side] }, VOICE[side].octave);
  if (b === 0)
    for (const hz of chordOf(bar)) {
      const len = dur * (i >= 112 ? 12 : 16);
      swell(t, { freq: hz, type: 'sawtooth', vol: VOL.pad / 2, attack: len / 3, len });
      swell(t, { freq: hz * 1.006, type: 'triangle', vol: VOL.pad, attack: len / 3, len });
    }
  if (isBreak) {
    if (b === 14) squelch(t, 330, VOL.slap / 2, dur * 2, audio.musicBus); // общее моргание перед кругом
    return;
  }
  if (b % 8 === 0 || b === 11) heartbeat(t, VOL.heart[1]);
  if (b === 4 || b === 12) squelch(t, 210, VOL.slap, 0.12, audio.musicBus);
  if (b % 4 === 2 || b === 8 || b === 0)
    tone(t, noteToHz(pitch(bar.root, b === 14 ? 4 : 0)), 'triangle', VOL.bass[1], dur * 2);
  if (danger && b % 2)
    tone(t, noteToHz(pitch(bar.root, b % 4 === 1 ? 2 : 4) + 12), 'triangle', VOL.tension[1] * danger, dur);
}

// ярость: один голос посередине, сердце колотится, бас скачет
function rage(step: LegendStep, bar: Bar) {
  const { t, i, dur, tension: danger } = step,
    b = i % BAR;
  sing(step, bar, 'up', { ...RAGE_VOICE, vol: VOL.rageVoice }, RAGE_VOICE.octave);
  if (i >= 126) return; // вдох перед новым кругом
  if (b % 4 === 0 || (i >= 64 && b === 14)) heartbeat(t, VOL.heart[2]);
  if (b === 4 || b === 12 || (i >= 112 && b % 2 === 0))
    squelch(t, 230, VOL.slap * (b % 8 === 4 ? 1.2 : 0.7), 0.1, audio.musicBus);
  if (b % 4 !== 1) {
    const hz = noteToHz(pitch(bar.root, b === 14 ? 4 : 0));
    say(t, { hz, mouth: [180, 700], vol: VOL.bass[2], len: dur * 0.9 });
  }
  if (i >= 64 && b % 8 === 0) for (const hz of chordOf(bar)) tone(t, hz, 'sawtooth', 0.05, dur * 3);
  if (!danger) return;
  if (b % 2) hiss(t, 1300, VOL.tension[2] * danger, 0.05, undefined, 'bandpass');
  if (b % 4 === 2) heartbeat(t, VOL.tension[2] * 0.6 * danger); // сердце бьётся вдвое чаще
}

const PARTS = [argue, agree, rage];

// Опасно, когда глаз вот-вот толкнёт или его постройка подошла к середине
function tension(battle: TwinsBattle) {
  const { field, neglect } = battle,
    middle = middleRow(field);
  const eyes = openEyes(battle).map(side => {
    const rows = field.blocks.filter((row, y) => sideOfRow(field, y) === side && row.some(Boolean)).length;
    return Math.max(neglect[side] / Math.max(1, patienceOf(battle) - 1), (rows / middle) * 1.3 - 0.3);
  });
  return Math.max(0, ...eyes);
}

const sfxHz = (side: Side, degree = 0) => noteToHz(VOICE[side].sfx + SCALE[degree]);

function cry(t: number, side: Side, sound: { from: number; to: number; vol: number; len: number }) {
  const hz = sfxHz(side);
  say(
    t,
    { hz: hz * sound.from, end: hz * sound.to, mouth: VOICE[side].mouth, vol: sound.vol, len: sound.len },
    audio.sfxBus,
  );
}

function hurt(t: number, side: Side, power = 1) {
  squelch(t, sfxHz(side), 0.16 * power, 0.16);
  cry(t, side, { from: 1.5, to: 0.8, vol: 0.26 * power, len: 0.3 });
}

// Щурится: голос ползёт вверх и подрагивает, веко сжимается рывками. Удара ещё нет
function squint(t: number, side: Side) {
  const len = TWINS.squintMs / 1000;
  cry(t, side, { from: 0.6, to: 1.15, vol: 0.15, len });
  for (let k = 0; k < 4; k++) squelch(t + len * [0, 0.3, 0.52, 0.7][k], sfxHz(side, k), 0.1, 0.09);
}

// толчок: тяжёлое мокрое тело упёрлось в постройку
function push(t: number, side: Side) {
  const isUp = side === 'up',
    len = TWINS.pushMs / 1000;
  tone(t, isUp ? 210 : 130, 'sine', 0.38, len, isUp ? 70 : 38, audio.sfxBus);
  sweep(t, { freq: isUp ? 1500 : 800, end: 200, vol: 0.5, attack: 0.02, len: len * 0.8 }, audio.sfxBus);
  cry(t, side, { from: 1, to: 0.6, vol: 0.14, len: len * 0.7 });
}

function lid(t: number, side: Side, vol: number) {
  squelch(t, sfxHz(side) * 0.8, vol, 0.11);
  tone(t, side === 'up' ? 260 : 150, 'sine', vol, 0.09, 80, audio.sfxBus);
}

const eachSide = (play: (t: number, side: Side) => void) => (t: number) =>
  SIDES.forEach(side => play(t, side));

const groan = (t: number, side: Side) =>
  cry(t, side, { from: 1.35, to: 0.45, vol: 0.27, len: (TWINS.closeMs / 1000) * 0.75 });

function growl(t: number, side: Side) {
  const len = (TWINS.rageMs / 1000) * 0.75;
  cry(t, side, { from: 0.5, to: 1.4, vol: 0.16, len });
  cry(t, side, { from: 0.53, to: 1.33, vol: 0.1, len });
  for (let k = 0; k < 4; k++) heartbeat(t + len * [0, 0.34, 0.6, 0.8][k], 0.18 + k * 0.03, audio.sfxBus);
}

function shed(t: number, side: Side) {
  sweep(t, { freq: 900, end: 220, vol: 0.4, attack: 0.05, len: 0.55 }, audio.sfxBus);
  for (let k = 0; k < TWINS.rageShedRows; k++)
    squelch(t + k * 0.13, sfxHz(side) * (1 - k * 0.15), 0.18, 0.15);
}

// один звук на два голоса: по высоте слышно, чей он
function eyePair<K extends string>(id: K, name: string, play: (t: number, side: Side) => void) {
  const up: LegendCue = { name: `Верхний: ${name}`, play: t => play(t, 'up') },
    down: LegendCue = { name: `Нижний: ${name}`, play: t => play(t, 'down') };
  return { [`${id}-up`]: up, [`${id}-down`]: down } as Record<`${K}-${Side}`, LegendCue>;
}

const cues = {
  ...eyePair('sent', 'забрал фигуру', (t, side) => squelch(t, sfxHz(side) * 0.9, 0.11, 0.15)),
  ...eyePair('blocked', 'фигуре мешают', (t, side) => lid(t, side, 0.11)),
  ...eyePair('hurt', 'больно', (t, side) => hurt(t, side)),
  ...eyePair('squint', 'щурится', squint),
  ...eyePair('pushed', 'толкает', push),
  ...eyePair('closed', 'закрывается', groan),
  ...eyePair('lid', 'дрожит веко', (t, side) => lid(t, side, 0.22)),
  ...eyePair('enraged', 'в ярости', growl),
  ...eyePair('shed', 'роняет ряды', shed),
  shut: { name: 'Моргнули вместе', play: eachSide((t, side) => lid(t, side, 0.17)) },
  open: {
    name: 'Открылись вместе',
    play: eachSide((t, side) => {
      squelch(t, sfxHz(side), 0.12, 0.14);
      cry(t + 0.04, side, { from: 1, to: 1, vol: 0.13, len: 0.38 });
    }),
  },
  split: {
    name: 'Фигура раздвоилась',
    play(t) {
      const len = TWINS.splitMs / 1000,
        freq = noteToHz(TONIC + 19);
      squelch(t, 300, 0.12, 0.12);
      swell(t, { freq, end: freq * 2, vol: 0.13, attack: 0.03, len }, audio.sfxBus);
      swell(t, { freq, end: freq / 2, vol: 0.18, attack: 0.03, len }, audio.sfxBus);
    },
  },
  grown: {
    name: 'Глаза срослись',
    play(t) {
      // голоса ползут навстречу и сходятся в одной ноте, нерв тянется с хлюпаньем
      const len = TWINS.nerveMs / 1000,
        meet = noteToHz(TONIC + 19);
      const common = { end: meet, mouth: [300, 1300], len };
      say(t, { ...common, hz: meet * 2, vol: 0.13 }, audio.sfxBus);
      say(t, { ...common, hz: meet / 2, vol: 0.18 }, audio.sfxBus);
      for (let k = 0; k < 6; k++) squelch(t + k * len * 0.14, 190 + k * 35, 0.1, 0.13);
    },
  },
  // дальше замены общих звуков
  clear: {
    name: 'Ряды собраны',
    play(t, power) {
      sweep(t, { freq: 1300, end: 350, vol: 0.3, attack: 0.03, len: 0.26 }, audio.sfxBus);
      [0, 2, 4, 6, 7, 9].slice(0, 2 + Math.min(4, power)).forEach((degree, k) => {
        const hz = noteToHz(pitch(0, degree) + 24);
        tone(t + 0.04 + k * 0.06, hz * 0.8, 'sine', 0.22, 0.16, hz, audio.sfxBus);
      });
    },
  },
  hurt: { name: 'Больно обоим', play: eachSide((t, side) => hurt(t, side, 0.6)) },
  phase: { name: 'Глоток перед фазой', play: t => tone(t, 240, 'sine', 0.26, 0.3, 60, audio.sfxBus) },
  won: {
    name: 'Победа',
    play: t =>
      // спор окончен: голоса сходятся с краёв к светлой терции
      [
        [43, 86],
        [50, 83],
        [55, 79],
        [59, 71],
      ].forEach(([low, high], k) => {
        const len = k === 3 ? 1 : 0.34;
        for (const [n, side, vol] of [
          [low, 'down', 0.21],
          [high, 'up', 0.12],
        ] as const)
          say(t + k * 0.2, { hz: noteToHz(n), mouth: VOICE[side].mouth, vol, len }, audio.sfxBus);
      }),
  },
  lost: {
    name: 'Поражение',
    play(t) {
      // оба довольно тянут мотив вниз и сглатывают
      [4, 2, 1, 0].forEach((degree, k) => {
        for (const side of SIDES) {
          const hz = noteToHz(pitch(0, degree) + VOICE[side].octave - 12),
            len = k === 3 ? 0.9 : 0.3;
          say(t + k * 0.28, { hz, end: hz * 0.94, mouth: VOICE[side].mouth, vol: 0.2, len }, audio.sfxBus);
        }
      });
      squelch(t + 1.6, 130, 0.25, 0.25);
    },
  },
} satisfies Record<string, LegendCue>;

// доли анимаций из twins-faces: когда веки смыкаются, когда наливается кровью выживший
const LID_SHARES = [0.28, 0.45, 0.62],
  UNISON_SHUT_SHARE = 0.24,
  UNISON_OPEN_SHARE = 0.58,
  GROWL_SHARE = 0.25;

export const twinsSound: LegendSound<TwinsBattle, keyof typeof cues> = {
  bpm: [92, 112, 146],
  step: step => PARTS[step.phase](step, BARS[step.phase][Math.floor(step.i / BAR)]),
  tension,
  cues,
  react(battle, event, play) {
    const flutter = (side: Side) =>
      LID_SHARES.forEach(share => play(`lid-${side}`, { delayMs: share * TWINS.closeMs }));
    switch (event.kind) {
      case 'damaged':
        if (!event.at) return false;
        play(`hurt-${sideOfRow(battle.field, event.at[1])}`);
        return true;
      case 'sent':
      case 'squint':
      case 'pushed':
      case 'shed':
        play(`${event.kind}-${event.side}`);
        return true;
      case 'blocked':
        for (const side of event.sides) play(`blocked-${side}`);
        return true;
      case 'grown':
        // стенд может открыть сразу ярость, тогда сцены срастания нет
        if (battle.phase === TWINS_PHASE.unison) play('grown');
        return true;
      case 'unison':
        play('shut', { delayMs: UNISON_SHUT_SHARE * TWINS.unisonMs });
        play('open', { delayMs: UNISON_OPEN_SHARE * TWINS.unisonMs });
        return true;
      case 'split':
        play('split');
        return true;
      case 'closed':
        play(`closed-${event.side}`);
        flutter(event.side);
        return true;
      case 'enraged':
        play(`enraged-${event.side}`, { delayMs: GROWL_SHARE * TWINS.rageMs });
        return true;
      case 'won': {
        // последний глаз своего «закрыт» не присылает; в ярости все фигуры в очереди летят к нему
        const last: Side = battle.queue.next[0]?.dir === 'up' ? 'up' : 'down';
        play(`closed-${last}`);
        flutter(last);
        play('won', { delayMs: TWINS.closeMs * 0.8 });
        return true;
      }
      default:
        return false;
    }
  },
};
