/** музыка и звуки Магнитуды: гул трансформатора, лязг железа и мотив, у которого есть отражение */
import { MAGNITUDE_MS as MS } from '../../../domain/config/modes/legend-magnitude';
import type { MagnitudeBattle } from '../../../domain/mechanics/legends/magnitude/turn-poles';
import { isWarning } from '../../../domain/mechanics/legends/magnitude/turn-poles';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';
import { type Swell, sweep, swell } from './instruments';
import type { LegendCue, LegendSound, LegendStep, PlayCue } from './legend-sound';

const STEPS_IN_BAR = 16,
  HALF_BARS = 4, // первые четыре такта тянет один полюс, вторые четыре другой
  STICKY_PHASE = 1;

// Ступени от ре в полутонах. Лады симметричны: вниз и вверх шаги одинаковые, поэтому отражённая мелодия
// и отражённые аккорды остаются в том же ладу. Во второй фазе соседи ре подтянуты к нему вплотную
const SCALES = [
  [0, 2, 3, 5, 7, 9, 10, 12], // дорийский: ре ми фа соль ля си до
  [0, 1, 3, 5, 7, 9, 11, 12], // ре ми♭ фа соль ля си до♯
];
// Номера ступеней, считая от полюса. Полюс, который тянет вниз, читает их вниз, второй вверх
const MOTIF = [
  [0, null, 0, 2, 3, null, 5, null],
  [1, null, 1, 4, 3, null, 6, null],
  [2, null, 2, 3, 4, null, 6, 4],
  [3, null, 3, 4, 6, null, null, null],
]; // восьмые
const CHORDS = [
  [0, 3, 5],
  [1, 3, 6],
  [2, 4, 6],
  [1, 3, 6],
];
const BASS = [0, 1, 2, 3]; // ре до си ля, отражение: ре ми фа соль

// какая восьмая мотива звучит на каждой шестнадцатой
const EVEN = [0, null, 1, null, 2, null, 3, null, 4, null, 5, null, 6, null, 7, null];
// нота прилипла, стучит на месте, и следующая опаздывает
const STUCK = [0, null, null, null, 2, null, 2, 2, null, 4, null, null, 6, null, 7, null];

const STOMPS = [
  [0, 8, 11],
  [0, 3, 8, 10],
];
const STUCK_STOMPS = [0, 3, 9, 10]; // сильная доля тоже опаздывает
const CLANKS = [4, 12];
const FILL_FROM = 10; // в конце каждой половины мелодия молчит и полюс переключается

const POLE = { bass: 38, hum: 50, down: 74, up: 62 }; // ре разных октав

const VOLUME = {
  lead: [0.16, 0.13],
  bass: [0.27, 0.23],
  hum: [0.21, 0.2],
  stomp: [0.26, 0.23],
  clank: [0.1, 0.1],
  filings: 0.045,
  pulse: 0.15,
};

// железо: частоты не складываются в аккорд, поэтому слышен лист, а не нота
const PLATE = [1, 1.51, 2.24, 3.13];
function clank(t: number, freq: number, vol: number, len: number, bus: AudioNode = audio.sfxBus) {
  PLATE.forEach((ratio, k) =>
    tone(t, freq * ratio, k ? 'triangle' : 'square', vol / (1 + k * 0.4), len / (1 + k * 0.3), 0, bus),
  );
  hiss(t, 1800, vol * 1.2, 0.05, bus, 'bandpass');
}

function stomp(t: number, vol: number) {
  tone(t, 130, 'sine', vol, 0.22, 42);
  hiss(t, 420, vol * 0.4, 0.09, undefined, 'lowpass');
}

function step({ t, i, dur, phase, tension }: LegendStep) {
  const beat = i % STEPS_IN_BAR,
    bar = Math.floor(i / STEPS_IN_BAR),
    row = bar % HALF_BARS,
    isUp = bar >= HALF_BARS,
    way = isUp ? 1 : -1,
    isSticky = phase >= STICKY_PHASE,
    isStuck = isSticky && bar % 2 === 1, // ровный такт между ними нужен: иначе спотыкание не слышно
    isFill = row === HALF_BARS - 1 && beat >= FILL_FROM;
  const pitch = (pole: number, degree: number) => noteToHz(pole + way * SCALES[phase][degree]);
  const low = pitch(POLE.bass, BASS[row]);

  if (beat % 4 === 0) {
    // Две близкие частоты бьются друг о друга: так гудит трансформатор. Гул набухает между ударами
    for (const shift of [0.996, 1.004])
      swell(t, {
        freq: pitch(POLE.hum, BASS[row]) * shift,
        type: 'sawtooth',
        vol: VOLUME.hum[phase] * (1 + 0.2 * tension),
        attack: dur * 2.4,
        len: dur * 5,
      });
  }

  if (!isFill && (isStuck ? STUCK_STOMPS : STOMPS[phase]).includes(beat)) {
    stomp(t, VOLUME.stomp[phase]);
    tone(t, low, 'triangle', VOLUME.bass[phase], dur * 5);
    swell(t, { freq: low * 2, type: 'sawtooth', vol: VOLUME.bass[phase] * 0.6, attack: dur, len: dur * 4 });
  } else if (!isFill && beat % 4 === 2) tone(t, low * 2, 'triangle', VOLUME.bass[phase] * 0.7, dur * 2);
  if (!isFill && CLANKS.includes(beat))
    clank(t, beat === 4 ? 294 : 262, VOLUME.clank[phase], 0.16, audio.musicBus);

  const degree = MOTIF[row][(isStuck ? STUCK : EVEN)[beat] ?? 1]; // вторая восьмая везде пустая
  if (degree !== null) {
    const freq = pitch(isUp ? POLE.up : POLE.down, degree),
      len = dur * (isStuck && (beat === 6 || beat === 7) ? 0.9 : 4.5);
    tone(t, freq, 'sawtooth', VOLUME.lead[phase], len);
    // второй голос набухает следом: нота тянется, как железо к магниту
    swell(t, { freq: freq * 1.005, type: 'sawtooth', vol: VOLUME.lead[phase], attack: len * 0.35, len });
    // октава со стороны другого полюса: во второй фазе тянут оба
    if (isSticky) tone(t, freq / 2, 'square', VOLUME.lead[phase] * 0.45, len);
  }

  if (isFill) fill(t, beat, dur, phase, isUp);
  filings(t, beat, dur, tension, isSticky);
  // чем ближе смена, тем слышнее дрожь по звукам аккорда
  if (tension > 0 && (isSticky || beat % 2 === 1))
    tone(
      t,
      pitch(isUp ? POLE.up : POLE.down, CHORDS[row][(isSticky ? beat : beat >> 1) % 3]),
      'square',
      VOLUME.pulse * tension,
      dur * 1.6,
    );
}

// перещёлкивание полюса: железо катится туда, куда тянет следующий
function fill(t: number, beat: number, dur: number, phase: number, isUp: boolean) {
  const k = beat - FILL_FROM;
  if (k === 0) {
    const [freq, end] = isUp ? [1600, 300] : [300, 1600];
    sweep(t, { freq, end, vol: 0.2, attack: dur * 5, len: dur * 6 });
  }
  if (phase < STICKY_PHASE && k % 2) return;
  const run = SCALES[phase][k + 2], // приходит ровно в ре, с которого начнёт другой полюс
    drop = noteToHz(isUp ? 62 - run : 50 + run);
  tone(t, drop, 'triangle', 0.36, dur * 1.6, drop * 0.7);
  if (k % 2 === 0) clank(t, 294, 0.05 + k * 0.012, 0.1, audio.musicBus);
}

function filings(t: number, beat: number, dur: number, tension: number, isSticky: boolean) {
  const vol = VOLUME.filings * (beat % 4 === 2 ? 1.6 : 0.7 + tension * 0.8);
  if (beat % 2 === 0 || isSticky) hiss(t, 5200, vol, 0.035);
  if (tension > 0) hiss(t + dur / 2, 3200, VOLUME.filings * tension, 0.025, undefined, 'bandpass');
}

// ---------- звуки боя ----------
const beep = (t: number, freq: number, type: OscillatorType, vol: number, len: number, end = 0) =>
  tone(t, freq, type, vol, len, end, audio.sfxBus);
const rise = (t: number, sound: Swell) => swell(t, sound, audio.sfxBus);
const grit = (t: number, freq: number, vol: number, len: number, kind: BiquadFilterType = 'bandpass') =>
  hiss(t, freq, vol, len, audio.sfxBus, kind);
const seconds = (ms: number) => ms / 1000;
const FLIP_IMPACT_MS = MS.flip * 0.56, // те же доли, что в magnitude-view
  HURT_IMPACT_MS = 250, // цифра долетает до морды
  PICK_IMPACT_MS = 250,
  RELEASE_IMPACT_MS = MS.release * 0.87;
const COUNT_NOTES = [81, 74, 69]; // осталась одна фигура, две, больше: чем меньше, тем выше
const HOLES_FULL = 12; // столько дырок это уже полная беда

// полюс тянет постройку: гул разгоняется в ту сторону, куда она летит
function pull(t: number, from: number, to: number) {
  const len = seconds(FLIP_IMPACT_MS);
  for (const shift of [1, 1.012])
    rise(t, { freq: from * shift, end: to * shift, type: 'sawtooth', vol: 0.11, attack: len * 0.9, len });
  sweep(t, { freq: from * 4, end: to * 4, vol: 0.4, attack: len * 0.9, len }, audio.sfxBus);
}

const cues = {
  count: {
    name: 'Отсчёт до смены',
    play(t, left) {
      const freq = noteToHz(COUNT_NOTES[Math.min(left, COUNT_NOTES.length) - 1]);
      for (const at of [0, 0.14]) beep(t + at, freq, 'square', 0.13, 0.12);
      beep(t + 0.14, freq / 2, 'triangle', 0.18, 0.34);
    },
  },
  tug: {
    name: 'Спящий полюс дёргает поле',
    play(t) {
      for (const [at, vol] of [
        [0.12, 0.16],
        [0.46, 0.26],
      ]) {
        rise(t + at, { freq: 73, end: 147, type: 'sawtooth', vol: vol * 0.7, attack: 0.2, len: 0.34 });
        clank(t + at + 0.3, 196, vol * 0.4, 0.12);
      }
    },
  },
  mark: {
    name: 'Блок отмечен',
    play(t) {
      beep(t, 440, 'square', 0.12, 0.05);
      beep(t + 0.07, 415, 'square', 0.12, 0.3); // нота осела и прилипла
    },
  },
  scrape: {
    name: 'Опилки сбиваются в мусор',
    play(t) {
      const len = seconds(MS.fill);
      sweep(t, { freq: 2600, end: 500, vol: 0.4, attack: len * 0.7, len }, audio.sfxBus);
      for (let k = 0; k < 10; k++) grit(t + (len * k) / 10, 2400 - k * 160, 0.12 + k * 0.022, 0.05);
    },
  },
  packed: {
    name: 'Мусор застрял',
    play(t) {
      beep(t, 150, 'triangle', 0.34, 0.12, 70);
      grit(t, 900, 0.25, 0.08);
    },
  },
  weld: {
    name: 'Серая полоса',
    play(t) {
      sweep(t, { freq: 900, end: 2400, vol: 0.32, attack: 0.25, len: 0.5 }, audio.sfxBus);
      for (const f of [98, 99.5]) beep(t, f, 'sawtooth', 0.15, 0.5);
    },
  },
  wake: {
    name: 'Просыпается другой полюс',
    play(t) {
      const len = seconds(MS.wake);
      // один сползает, другой поднимается ему навстречу
      rise(t, { freq: 294, end: 73, type: 'triangle', vol: 0.26, attack: 0.05, len: len * 0.8 });
      rise(t, { freq: 73, end: 294, type: 'sawtooth', vol: 0.15, attack: len * 0.8, len: len * 1.05 });
    },
  },
  flyUp: { name: 'Постройка летит вверх', play: t => pull(t, 65, 260) },
  flyDown: { name: 'Постройка летит вниз', play: t => pull(t, 260, 65) },
  clang: {
    name: 'Удар о другой полюс',
    play(t, power) {
      beep(t, 125, 'sine', 0.24 * power, 0.5, 34);
      clank(t, 147, 0.09 * power, 0.7);
      grit(t, 700, 0.24 * power, 0.25, 'lowpass');
      clank(t + 0.12, 220, 0.045 * power, 0.25); // постройка осела
    },
  },
  grip: {
    name: 'Залипший блок держится',
    play(t) {
      for (let k = 0; k < 7; k++) beep(t + k * 0.07, 233 + (k % 2) * 14, 'sawtooth', 0.09 + k * 0.012, 0.07);
    },
  },
  release: {
    name: 'Блок отлипает',
    play(t) {
      beep(t, 330, 'square', 0.13, 0.05, 520);
      const land = t + seconds(RELEASE_IMPACT_MS);
      clank(land, 247, 0.07, 0.14);
      beep(land, 150, 'triangle', 0.24, 0.12, 60);
    },
  },
  crack: {
    name: 'Полоса трескается',
    play(t) {
      for (const [k, at] of [0, 0.16, 0.28, 0.36, 0.42, 0.46].entries()) {
        grit(t + at, 1300 + k * 200, 0.3 + k * 0.04, 0.05);
        beep(t + at, 240 + k * 30, 'square', 0.08, 0.04, 120);
      }
    },
  },
  shards: {
    name: 'Полоса разбита',
    play(t) {
      grit(t, 1500, 0.3, 0.3);
      [0, 0.07, 0.13, 0.22, 0.34].forEach((at, k) => clank(t + at, 392 - k * 42, 0.075 - k * 0.01, 0.14));
    },
  },
  pickaxe: {
    name: 'Кирка',
    play(t) {
      clank(t, 440, 0.07, 0.12);
      beep(t, 200, 'triangle', 0.18, 0.09, 80);
    },
  },
  hurt: {
    name: 'Боссу больно',
    play(t) {
      clank(t, 175, 0.08, 0.22);
      beep(t, 260, 'sawtooth', 0.14, 0.24, 104);
    },
  },
  phase: {
    name: 'Новая фаза',
    play(t) {
      const len = seconds(MS.phase);
      rise(t, { freq: 55, end: 165, type: 'sawtooth', vol: 0.14, attack: len * 0.4, len: len * 0.62 });
      // железки слетаются и прилипают, каждая ближе к предыдущей
      [0.4, 0.51, 0.58, 0.63, 0.67, 0.7].forEach((k, n) => clank(t + len * k, 165 + n * 22, 0.075, 0.12));
      for (const f of [73.4, 77.8, 110]) beep(t + len * 0.72, f, 'sawtooth', 0.12, len * 0.4, f * 0.8);
      beep(t + len * 0.72, 120, 'sine', 0.3, 0.6, 36);
    },
  },
  won: {
    name: 'Победа: размагнитился',
    play(t) {
      beep(t, 196, 'sawtooth', 0.16, 1.2, 37); // ток пропал
      clank(t + 1.25, 131, 0.1, 0.5); // подкова раскололась
      // мотив и отражение идут навстречу и сходятся на одном ре
      [50, 53, 55, 57, 62].forEach((n, k) => {
        const at = t + 1.45 + k * 0.13,
          len = n === 62 ? 1 : 0.24;
        beep(at, noteToHz(n), 'triangle', 0.2, len);
        beep(at, noteToHz(124 - n), 'triangle', 0.15, len);
      });
      for (const n of [54, 57]) beep(t + 1.97, noteToHz(n), 'triangle', 0.09, 1);
    },
  },
  lost: {
    name: 'Поражение',
    play(t) {
      pull(t, 65, 196);
      clank(t + 0.55, 123, 0.085, 0.6);
      beep(t + 0.55, 110, 'sine', 0.22, 0.8, 30);
      // хохочут по очереди два лица, низкое и высокое
      for (let k = 0; k < 6; k++)
        beep(t + 1 + k * 0.17, (k % 2 ? 185 : 123) - k * 6, 'sawtooth', 0.24, 0.14, k % 2 ? 104 : 73);
    },
  },
} satisfies Record<string, LegendCue>;

type CueId = keyof typeof cues;
type Event = MagnitudeBattle['events'][number];

// событие: один звук и через сколько после начала анимации
const SIMPLE: Partial<Record<Event['kind'], [CueId, number]>> = {
  marked: ['mark', 420], // приходит вместе с отсчётом, звучит после него
  filling: ['scrape', 0],
  waking: ['wake', 0],
  released: ['release', 0],
  stripsBroken: ['shards', 0],
  picked: ['pickaxe', PICK_IMPACT_MS],
  damaged: ['hurt', HURT_IMPACT_MS],
};

function react(_: MagnitudeBattle, event: Event, play: PlayCue<CueId>) {
  const simple = SIMPLE[event.kind];
  if (simple) play(simple[0], { delayMs: simple[1] });
  else if (event.kind === 'warned') {
    play('count', { power: event.left });
    if (event.left === 1) play('tug');
  } else if (event.kind === 'filled') play(event.strips.length ? 'weld' : 'packed');
  else if (event.kind === 'rowsLit') {
    if (event.strips.length) play('crack');
  } else if (event.kind === 'flipped') {
    if (event.distance) play(event.to === 'up' ? 'flyUp' : 'flyDown');
    play('clang', { power: event.distance ? 1 : 0.4, delayMs: FLIP_IMPACT_MS });
    if (event.pinned) play('grip');
  } else return false;
  return true;
}

export const magnitudeSound: LegendSound<MagnitudeBattle, CueId> = {
  bpm: [96, 118],
  step,
  // смена близко, а дырки не закрыты
  tension(battle) {
    const near = battle.schedule.left <= 1 ? 0.7 : isWarning(battle) ? 0.4 : 0;
    return near + 0.3 * Math.min(1, battle.holes.length / HOLES_FULL);
  },
  cues,
  react,
};
