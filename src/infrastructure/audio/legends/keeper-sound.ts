/** звук Хранителя времени: тиканье ведёт ритм, бой часов, мелодия возвращается призраком самой себя */
import { KEEPER } from '../../../domain/config/modes/legend-keeper';
import { type KeeperBattle, forecastCopy } from '../../../domain/mechanics/legends/keeper/keeper-copy';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';
import { swell, sweep } from './instruments';
import type { LegendCue, LegendSound, LegendStep } from './legend-sound';

const BAR = 16; // шестнадцатых в такте
const RECORD_FLIGHT_MS = 640; // силуэт летит с поля в окошко часов: MS.record в keeper-view
// доли анимаций, как их рисует keeper-view
const STRIKE_SHARES = { bell: 0.2, second: 0.28, third: 0.36, flight: 0.55, chosen: 0.86 },
  BURST_SHARE = 0.42;

// ---------- ноты ----------
type Phrase = number[]; // такт по шестнадцатым; нота тянется до следующей, 0: новой ноты нет
interface Bar {
  bass: number;
  chord: number[];
}
const LIMP = [0, 3, 6, 8, 11, 14]; // шаги мотива; во второй фазе хромает и сам ход часов

// Мотив всех фраз: маятник. Качается от одной ноты всё ближе к ней, пока не затихнет
const ECHO = {
  // каждые два такта держатся на общих нотах: через такт ту же фразу поёт призрак
  bars: [
    { bass: 38, chord: [57, 62, 65] }, // Dm
    { bass: 41, chord: [57, 60, 65] }, // F
    { bass: 34, chord: [58, 62, 65] }, // Bb
    { bass: 43, chord: [58, 62, 67] }, // Gm
    { bass: 41, chord: [57, 60, 65] }, // F
    { bass: 38, chord: [57, 62, 65] }, // Dm
    { bass: 33, chord: [57, 61, 64] }, // A
    { bass: 33, chord: [57, 61, 67] }, // A7
  ] satisfies Bar[],
  phrases: [
    [69, 0, 0, 77, 0, 0, 69, 0, 74, 0, 0, 69, 0, 0, 72, 0],
    [70, 0, 0, 77, 0, 0, 70, 0, 74, 0, 0, 70, 0, 0, 72, 0],
    [81, 0, 0, 0, 79, 0, 77, 0, 0, 0, 0, 72, 0, 0, 74, 0],
    [69, 0, 0, 79, 0, 0, 69, 0, 76, 0, 0, 69, 0, 0, 73, 0],
  ] satisfies Phrase[],
  // пока поёт призрак, снизу отвечает виолончель
  answers: [
    [57, 0, 0, 0, 0, 0, 0, 0, 53, 0, 0, 0, 0, 0, 0, 0],
    [58, 0, 0, 0, 0, 0, 0, 0, 55, 0, 0, 0, 0, 0, 0, 0],
    [57, 0, 0, 0, 0, 0, 0, 0, 53, 0, 0, 0, 0, 0, 0, 0],
    [57, 0, 0, 0, 0, 0, 55, 0, 0, 0, 52, 0, 0, 0, 0, 0],
  ] satisfies Phrase[],
};

const GHOST = {
  // круг из четырёх тактов: копия ложится на ту же гармонию, под которую записана
  bars: [
    { bass: 38, chord: [50, 57, 65] }, // Dm
    { bass: 34, chord: [50, 58, 65] }, // Bb
    { bass: 31, chord: [50, 58, 67] }, // Gm
    { bass: 33, chord: [49, 57, 67] }, // A7
  ] satisfies Bar[],
  record: [
    [69, 0, 0, 77, 0, 0, 69, 0, 74, 0, 0, 69, 0, 0, 72, 0],
    [70, 0, 0, 77, 0, 0, 70, 0, 74, 0, 0, 70, 0, 0, 72, 0],
    [70, 0, 0, 79, 0, 0, 70, 0, 74, 0, 0, 70, 0, 0, 74, 0],
    [69, 0, 0, 79, 0, 0, 69, 0, 76, 0, 0, 69, 0, 0, 73, 0],
  ] satisfies Phrase[],
  // новая мелодия поверх записи: длинные ноты там, где копия бежит
  over: [
    [86, 0, 0, 0, 84, 0, 81, 0, 0, 0, 79, 0, 81, 0, 0, 0],
    [86, 0, 0, 0, 84, 0, 82, 0, 0, 0, 79, 0, 82, 0, 0, 0],
    [82, 0, 0, 0, 84, 0, 86, 0, 0, 0, 0, 0, 82, 0, 79, 0],
    [81, 0, 0, 0, 79, 0, 76, 0, 0, 0, 79, 0, 85, 0, 0, 0],
  ] satisfies Phrase[],
};

// ---------- инструменты ----------
// щелчок шестерёнки: низкий «так» отличается от «тик» только высотой
function tick(t: number, freq: number, vol: number, bus: AudioNode = audio.musicBus) {
  tone(t, freq, 'triangle', vol, 0.045, freq * 0.6, bus);
  hiss(t, 2300, vol * 0.5, 0.025, bus, 'bandpass');
}

// тот же щелчок задом наперёд: нарастает и обрывается
function tickBack(t: number, freq: number, vol: number, bus: AudioNode = audio.musicBus) {
  swell(t, { freq: freq * 0.7, end: freq, type: 'triangle', vol, attack: 0.08, len: 0.1 }, bus);
}

const CHIME_PARTIALS = [
  [1, 1],
  [2, 0.45],
  [3, 0.2],
  [4.2, 0.1],
];
function chime(t: number, freq: number, vol: number, len: number, bus: AudioNode = audio.musicBus) {
  for (const [ratio, share] of CHIME_PARTIALS)
    tone(t, freq * ratio, 'sine', vol * share, len / Math.sqrt(ratio), 0, bus);
}

// башенный колокол: гул октавой ниже и малая терция, от которой бой часов звучит мрачно
function bell(t: number, freq: number, vol: number, len: number, bus = audio.sfxBus) {
  chime(t, freq, vol, len, bus);
  tone(t, freq / 2, 'sine', vol * 0.8, len, 0, bus);
  tone(t, freq * 1.19, 'sine', vol * 0.35, len * 0.6, 0, bus);
  hiss(t, 1400, vol * 0.4, 0.05, bus, 'bandpass');
}

function playPhrase(phrase: Phrase, step: number, play: (freq: number, length: number) => void) {
  if (!phrase[step]) return;
  const next = phrase.findIndex((note, k) => k > step && note);
  play(noteToHz(phrase[step]), (next < 0 ? BAR : next) - step);
}

// музыкальная шкатулка внутри часов
function musicBox(t: number, freq: number, len: number, vol: number) {
  swell(t, { freq, type: 'triangle', vol, attack: 0.014, len: len * 1.4 + 0.2 });
  swell(t, { freq: freq * 2, vol: vol * 0.35, attack: 0.005, len });
}

// мягкое начало у баса: в первой доле такта он не бьёт в одну точку с шестерёнкой и ударом
function low(t: number, note: number, len: number, vol: number) {
  swell(t, { freq: noteToHz(note), type: 'triangle', vol, attack: 0.05, len });
}

// у призрака нет удара: нота проступает из воздуха и чуть расстроена
function ghostVoice(t: number, freq: number, len: number, vol: number) {
  for (const detune of [0.996, 1.004])
    swell(t, { freq: freq * detune, vol, attack: Math.min(0.06, len / 3), len: len + 0.25 });
}

function pad(t: number, chord: number[], len: number, vol: number) {
  for (const n of chord)
    swell(t, { freq: noteToHz(n), type: 'triangle', vol, attack: len * 0.3, len: len * 1.05 });
}

// ---------- музыка ----------
// «Эхо»: ровные часы, такт поёт шкатулка, такт отвечает призрак
function echo({ t, i, dur, tension }: LegendStep) {
  const b = i % BAR,
    bar = Math.floor(i / BAR),
    { bass, chord } = ECHO.bars[bar],
    pair = bar >> 1,
    isGhost = bar % 2 === 1,
    isLate = bar >= 4,
    isFill = i >= 120;

  if (b % 8 === 0) tick(t, 1250, 0.2);
  if (b % 8 === 4) tick(t, 900, 0.18);
  if (b % 4 === 2) tick(t, 1700, isLate ? 0.12 : 0.07);
  // пружина раскручивается: в сбивке щелчки сами становятся чаще
  if (b % 2 === 1) tick(t, isFill ? 1100 + (i - 120) * 90 : 1900, isFill ? 0.16 : 0.16 * tension);

  if (b === 0 || (isLate && b === 10)) tone(t, 95, 'sine', b ? 0.26 : 0.32, 0.25, 42);
  if (b === 0) {
    low(t, bass, dur * 12, 0.42);
    pad(t, chord, dur * BAR, 0.1);
  }
  if (b === 8) low(t, bass + (bass > 40 ? -5 : 7), dur * 11, 0.36);
  if (i === 124) low(t, 37, dur * 4, 0.34); // до-диез тянет обратно в ре
  if (b % 4 === 2) low(t, bass + 12, dur * 3, 0.45 * tension);
  if (i % 64 === 0) chime(t, noteToHz(bass + 24), 0.09, 2.2);

  if (!isGhost)
    return playPhrase(ECHO.phrases[pair], b, (freq, length) => musicBox(t, freq, length * dur, 0.28));
  playPhrase(ECHO.phrases[pair], b, (freq, length) => {
    ghostVoice(t, freq * 2, length * dur, 0.1);
    ghostVoice(t, freq, length * dur, 0.05);
  });
  playPhrase(ECHO.answers[pair], b, (freq, length) =>
    swell(t, { freq, type: 'triangle', vol: 0.22, attack: 0.09, len: length * dur * 1.2 }),
  );
}

// «Призрак прошлого»: четыре такта запись, четыре та же запись звучит под новой мелодией
function ghost({ t, i, dur, tension }: LegendStep) {
  const b = i % BAR,
    bar = Math.floor(i / BAR),
    { bass, chord } = GHOST.bars[bar % 4],
    isReplay = bar >= 4,
    isFill = i >= 120,
    limp = LIMP.indexOf(b);

  if (limp >= 0) tick(t, limp % 2 ? 900 : 1250, 0.18);
  if (b % 4 === 2) tickBack(t, 1500, isReplay ? 0.14 : 0.09); // часы идут и вперёд, и назад
  if (b % 2 === 1) tick(t, 2000, 0.04 + 0.12 * tension);

  if (!isFill && (b % 8 === 0 || (isReplay && b % 8 === 6)))
    tone(t, 115, 'sine', b % 8 ? 0.28 : 0.36, 0.2, 40);
  if (b % 8 === 4) hiss(t, 1500, 0.2, 0.09, undefined, 'bandpass');
  if (b % 2 === 0) {
    const jump = limp > 0 && limp % 2 ? 12 : b === 6 ? 7 : 0;
    low(t, bass + jump, dur * 3, 0.34);
    tone(t, noteToHz(bass + 12 + jump), 'sawtooth', 0.05, dur * 1.8);
  } else tone(t, noteToHz(bass + 12), 'sawtooth', 0.17 * tension, dur * 1.8);
  if (b % 8 === 3) tone(t, 100, 'sine', 0.4 * tension, 0.22, 45); // сердце сбивается вместе с часами
  if (b === 0) pad(t, chord, dur * BAR, isReplay ? 0.09 : 0.08);
  if (i === 0 || i === 64) chime(t, noteToHz(50), 0.09, 2);
  if (i === 0) tick(t + dur / 2, 500, 0.14); // щёлкнула кнопка записи
  if (i === 56) sweep(t, { freq: 2600, end: 300, vol: 0.16, attack: dur * 7, len: dur * 8 }); // перемотка
  if (isFill) tick(t, 700 + (i - 120) * 130, 0.15);
  if (i === 120) sweep(t, { freq: 400, end: 2200, vol: 0.14, attack: dur * 7, len: dur * 8 });

  const phrase = GHOST.record[bar % 4];
  if (!isReplay) return playPhrase(phrase, b, (freq, len) => musicBox(t, freq, len * dur, 0.28));
  playPhrase(phrase, b, (freq, len) => {
    ghostVoice(t, freq, len * dur, 0.085);
    ghostVoice(t + dur * 0.25, freq * 2, len * dur, 0.025);
  });
  playPhrase(GHOST.over[bar % 4], b, (freq, len) => {
    musicBox(t, freq, len * dur, 0.19);
    tone(t, freq / 2, 'square', 0.035, len * dur);
  });
}

// ---------- насколько опасно ----------
function dangerOf(battle: KeeperBattle) {
  const { copy, cycle, field, phase } = battle,
    top = field.blocks.findIndex(row => row.some(Boolean)),
    height = top < 0 ? 0 : 1 - top / field.height,
    crowd = Math.max(0, height * 2 - 1), // башня опасна с половины поля
    tape = cycle.tape.records.length / cycle.tape.size;
  // красный контур на поле: копия закроет вход
  if (copy && forecastCopy(battle)?.isDeadly) return 1;
  const threat = copy ? (copy.movesLeft > 1 ? 0.6 : 0.8) : phase && cycle.rest ? 0 : tape * 0.4;
  return Math.max(threat, crowd);
}

// ---------- звуки ----------
const seconds = (ms: number) => ms / 1000;
const SECTOR_NOTES = [62, 65, 69, 72]; // у каждого деления своя нота: её слышно при записи, выборе и повторе
const sectorHz = (power: number) => noteToHz(SECTOR_NOTES[(power - 1) % SECTOR_NOTES.length]);

const cues = {
  recorded: {
    name: 'Ход записан: силуэт в окошке', // power: какое деление, с единицы
    play(t, power) {
      tick(t, 1100, 0.1, audio.sfxBus);
      tick(t + 0.05, 800, 0.08, audio.sfxBus);
      chime(t + 0.05, sectorHz(power) * 2, 0.07, 0.35, audio.sfxBus);
    },
  },
  struck: {
    name: 'Бой часов',
    play(t) {
      const { bell: first, second, third } = STRIKE_SHARES,
        at = (share: number) => t + seconds(KEEPER.strikeMs) * share;
      // взвод: механизм поднимает молот
      sweep(t, { freq: 300, end: 1100, vol: 0.16, attack: 0.26, len: 0.3 }, audio.sfxBus);
      for (const k of [0, 1, 2]) tick(t + k * 0.08, 600 + k * 120, 0.12, audio.sfxBus);
      bell(at(first), noteToHz(50), 0.18, 2);
      bell(at(second), noteToHz(50), 0.08, 1.2);
      bell(at(third), noteToHz(57), 0.07, 1);
    },
  },
  chosen: {
    name: 'Эхо выбрано', // силуэт летит из часов и встаёт на место будущей копии
    play(t, power) {
      const len = seconds(KEEPER.strikeMs) * (STRIKE_SHARES.chosen - STRIKE_SHARES.flight),
        freq = sectorHz(power);
      swell(t, { freq: freq / 2, end: freq, vol: 0.13, attack: len * 0.8, len }, audio.sfxBus);
      for (const k of [0, 1]) chime(t + len + k * 0.12, freq, 0.17, 0.4, audio.sfxBus);
    },
  },
  rewound: {
    name: 'Перемотка: время назад',
    play(t) {
      const len = seconds(KEEPER.rewindMs);
      sweep(t, { freq: 2400, end: 260, vol: 0.3, attack: len * 0.85, len }, audio.sfxBus);
      swell(t, { freq: 880, end: 110, type: 'triangle', vol: 0.13, attack: len * 0.9, len }, audio.sfxBus);
      // мотив записи от конца к началу, каждая нота вывернута: сначала хвост, потом удар
      const notes = GHOST.record[0].filter(Boolean).reverse();
      notes.forEach((n, k) => {
        const at = t + (len - 0.18) * Math.sqrt(k / notes.length);
        swell(at, { freq: noteToHz(n), type: 'triangle', vol: 0.14, attack: 0.15, len: 0.17 }, audio.sfxBus);
        tickBack(at + 0.07, 1500 - k * 130, 0.12, audio.sfxBus);
      });
      tone(t + len - 0.03, 130, 'sine', 0.24, 0.2, 60, audio.sfxBus); // стрелка упёрлась в начало
    },
  },
  ghostOut: {
    name: 'Призрак вышел', // power: какой ход он повторит
    play(t, power) {
      const freq = sectorHz(power);
      sweep(t, { freq: 500, end: 1300, vol: 0.12, attack: 0.4, len: 0.75 }, audio.sfxBus);
      for (const detune of [0.992, 1.008])
        swell(t, { freq: freq * detune, vol: 0.1, attack: 0.25, len: 0.75 }, audio.sfxBus);
      swell(t + 0.2, { freq: freq * 1.5, vol: 0.06, attack: 0.25, len: 0.6 }, audio.sfxBus);
    },
  },
  copyHarden: {
    name: 'Копия твердеет',
    play(t) {
      const len = seconds(KEEPER.copy.hardenMs);
      swell(t, { freq: 220, end: 587, type: 'triangle', vol: 0.18, attack: len * 0.85, len }, audio.sfxBus);
      // корка схватывается всё чаще
      for (const share of [0, 0.4, 0.65, 0.82, 0.94])
        tick(t + len * share, 900 + share * 900, 0.14, audio.sfxBus);
    },
  },
  copyFall: {
    name: 'Копия падает',
    play(t) {
      const len = seconds(KEEPER.copy.fallMs);
      swell(t, { freq: 740, end: 98, type: 'triangle', vol: 0.24, attack: len * 0.8, len }, audio.sfxBus);
      sweep(t, { freq: 1800, end: 350, vol: 0.3, attack: len * 0.85, len }, audio.sfxBus);
    },
  },
  copyLanded: {
    name: 'Копия легла',
    play(t) {
      tone(t, 150, 'triangle', 0.32, 0.22, 46, audio.sfxBus);
      hiss(t, 700, 0.2, 0.1, audio.sfxBus, 'lowpass');
      chime(t, noteToHz(74), 0.1, 0.5, audio.sfxBus); // стеклянная, не такая, как живая фигура
    },
  },
  copyBroke: {
    name: 'Копия рассыпалась',
    play(t) {
      const gap = seconds(KEEPER.copy.breakMs) / 6;
      hiss(t, 1800, 0.3, 0.18, audio.sfxBus, 'bandpass');
      [86, 81, 77, 74, 69, 65].forEach((n, k) =>
        chime(t + k * gap, noteToHz(n), 0.17 - k * 0.015, 0.18, audio.sfxBus),
      );
    },
  },
  wiped: {
    name: 'Запись стёрта',
    play(t) {
      sweep(t, { freq: 1500, end: 500, vol: 0.13, attack: 0.12, len: 0.42 }, audio.sfxBus);
      [72, 69, 65, 62].forEach((n, k) =>
        tone(t + k * 0.08, noteToHz(n), 'triangle', 0.11, 0.1, 0, audio.sfxBus),
      );
    },
  },
  hurt: {
    name: 'Больно: стекло трескается',
    play(t) {
      tone(t, 260, 'triangle', 0.22, 0.2, 90, audio.sfxBus);
      hiss(t, 2200, 0.24, 0.06, audio.sfxBus, 'bandpass');
      for (const [k, freq] of [1870, 1410, 2230].entries())
        tone(t + 0.03 + k * 0.05, freq, 'sine', 0.07, 0.12, 0, audio.sfxBus);
      // пружина дребезжит
      for (const k of [0, 1, 2, 3])
        tone(t + 0.1 + k * 0.09, 330 - k * 40, 'triangle', 0.13 - k * 0.025, 0.1, 250 - k * 30, audio.sfxBus);
    },
  },
  phase: {
    name: 'Корпус трещит',
    play(t) {
      const len = seconds(KEEPER.openMs) * BURST_SHARE;
      swell(t, { freq: 55, end: 147, type: 'sawtooth', vol: 0.12, attack: len * 0.95, len }, audio.sfxBus);
      // механизм идёт вразнос: щелчки сбиваются в дробь
      for (let k = 0; k < 16; k++)
        tick(t + len * Math.sqrt(k / 16), k % 2 ? 900 : 1300, 0.1 + k * 0.01, audio.sfxBus);
    },
  },
  caseBurst: {
    name: 'Стекло вылетает, призрак свободен',
    play(t) {
      bell(t, noteToHz(38), 0.15, 1.4);
      hiss(t, 1500, 0.3, 0.45, audio.sfxBus, 'bandpass');
      [2100, 1650, 2480, 1320, 1900].forEach((freq, k) =>
        tone(t + 0.04 + k * 0.07, freq, 'sine', 0.06, 0.16, 0, audio.sfxBus),
      );
      for (const n of [62, 65, 69])
        swell(t + 0.1, { freq: noteToHz(n), vol: 0.07, attack: 0.5, len: 1.25 }, audio.sfxBus);
    },
  },
  won: {
    name: 'Победа: часы встали',
    play(t) {
      // ход замедляется, последнее «так», тишина, и бой уже в мажоре
      for (const [k, at] of [0, 0.14, 0.32, 0.56, 0.9].entries())
        tick(t + at, k % 2 ? 900 : 1250, 0.3 - k * 0.03, audio.sfxBus);
      sweep(t + 1, { freq: 1700, end: 500, vol: 0.14, attack: 0.05, len: 0.6 }, audio.sfxBus); // шестерни
      [62, 66, 69, 74, 78, 81].forEach((n, k) =>
        chime(t + 1.2 + k * 0.13, noteToHz(n), 0.15, k < 5 ? 0.8 : 1.4, audio.sfxBus),
      );
      tone(t + 1.2, noteToHz(38), 'triangle', 0.22, 2, 0, audio.sfxBus);
    },
  },
  lost: {
    name: 'Поражение: время замерло',
    play(t) {
      tick(t, 1250, 0.24, audio.sfxBus);
      tick(t + 0.3, 900, 0.24, audio.sfxBus);
      bell(t + 0.55, noteToHz(45), 0.14, 1.9); // третий щелчок уже не звучит
      for (const n of [57, 62, 65])
        tone(t + 0.6, noteToHz(n), 'triangle', 0.09, 1.8, noteToHz(n - 7), audio.sfxBus);
    },
  },
} satisfies Record<string, LegendCue>;

export const keeperSound: LegendSound<KeeperBattle, keyof typeof cues> = {
  bpm: [96, 126],
  step: step => (step.phase ? ghost(step) : echo(step)),
  tension: dangerOf,
  cues,
  react(_, event, play) {
    switch (event.kind) {
      case 'recorded':
        play('recorded', { power: event.sector + 1, delayMs: RECORD_FLIGHT_MS });
        return true;
      case 'struck':
        play('struck');
        play('chosen', { power: event.sector + 1, delayMs: KEEPER.strikeMs * STRIKE_SHARES.flight });
        return true;
      case 'ghostOut':
        play('ghostOut', { power: event.sector + 1 });
        return true;
      case 'copyFell':
        play('copyHarden');
        play('copyFall', { delayMs: event.hardenMs });
        return true;
      case 'phase':
        play('phase');
        play('caseBurst', { delayMs: KEEPER.openMs * BURST_SHARE });
        return true;
      case 'rewound':
      case 'copyLanded':
      case 'copyBroke':
      case 'wiped':
        play(event.kind);
        return true;
      default:
        return false; // hurt, won и lost подменены по имени
    }
  },
};
