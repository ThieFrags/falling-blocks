/** звук заставок перед боем с легендарным боссом: идёт по тем же долям, что и картинка */
import type { LegendKey } from '../../../domain/types';
import {
  LEGEND_INTRO_BEATS as BEATS,
  LEGEND_INTRO_MS,
  SINGULARITY_INTRO_BEATS as ABYSS,
} from '../../../domain/config/modes/legend-match';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';
import { swell, sweep } from './instruments';
import { cuesOf, inLegendBus } from './legend-player';
import { LEGEND_SOUNDS } from './legend-sounds';

type Cue = [share: number, id: string, volume?: number];

// Голос заставки это звуки самого босса. root: нота гула под ними
const VOICES: Record<Exclude<LegendKey, 'singularity'>, { root: number; cues: Cue[] }> = {
  magnitude: {
    root: 38,
    cues: [
      [0.06, 'mark'],
      [0.14, 'tug'],
      [BEATS.detail + 0.02, 'count'],
      [BEATS.detail + 0.09, 'count'],
      [BEATS.detail + 0.16, 'tug'],
      [BEATS.slam, 'clang'],
      [BEATS.leave, 'wake', 0.7],
    ],
  },
  twins: {
    root: 43,
    cues: [
      [0.02, 'lid-up'],
      [0.08, 'squint-up'],
      [BEATS.detail, 'lid-down'],
      [BEATS.detail + 0.05, 'squint-down'],
      [BEATS.slam, 'open'],
      [BEATS.slam + 0.03, 'enraged-up', 0.8],
      [BEATS.leave, 'shut'],
    ],
  },
  eater: {
    root: 38,
    cues: [
      [0.05, 'rumble'],
      [BEATS.detail, 'chomp'],
      [BEATS.detail + 0.06, 'order'],
      [BEATS.slam, 'chomp'],
      [BEATS.slam + 0.02, 'roar', 0.9],
      [BEATS.leave - 0.03, 'gulp'],
    ],
  },
  keeper: {
    root: 38,
    cues: [
      [0.03, 'recorded'],
      [0.1, 'recorded'],
      [0.17, 'recorded'],
      [BEATS.detail, 'rewound', 0.8],
      [BEATS.slam, 'struck'],
      [BEATS.leave, 'wiped'],
    ],
  },
  architect: {
    root: 43,
    cues: [
      [0.03, 'draft'],
      [0.12, 'scaffoldWindup'],
      [BEATS.detail, 'draft'],
      [BEATS.detail + 0.05, 'demolishWindup'],
      [BEATS.slam, 'demolish', 0.8],
      [BEATS.slam + 0.05, 'scaffoldStop'],
      [BEATS.leave, 'shift', 0.7],
    ],
  },
};

let bus: GainNode | null = null;

// всё, что звучит внутри play, пойдёт через свою громкость, и заставку можно оборвать
function through(volume: number, output: AudioNode, play: () => void) {
  const { sfxBus } = audio,
    gain = audio.ctx!.createGain();
  gain.gain.value = volume;
  gain.connect(output);
  audio.sfxBus = gain;
  try {
    play();
  } finally {
    audio.sfxBus = sfxBus;
  }
  return gain;
}

const cueAt = (key: LegendKey, t: number, id: string, volume = 1) =>
  through(volume, audio.sfxBus, () => cuesOf(LEGEND_SOUNDS[key])[id].play(t, 1));

// удар всем весом: щелчок, низ и долгий гул
function impact(t: number, power: number) {
  const { sfxBus } = audio;
  hiss(t, 3000, 0.16 * power, 0.06, sfxBus);
  tone(t, 120, 'sine', 0.42 * power, 1.3, 27, sfxBus);
  tone(t + 0.02, 62, 'triangle', 0.22 * power, 1.8, 24, sfxBus);
  sweep(t, { freq: 900, end: 90, vol: 0.32 * power, attack: 0.01, len: 1.5 }, sfxBus, 'lowpass');
}

function bossIntro(key: Exclude<LegendKey, 'singularity'>, start: number, length: number) {
  const { root, cues } = VOICES[key],
    { sfxBus } = audio,
    at = (share: number) => start + share * length;
  // гул нарастает до удара
  for (const [n, detune] of [
    [root - 12, 1],
    [root, 1.004],
    [root + 7, 0.997],
  ])
    swell(
      start,
      {
        freq: noteToHz(n) * detune,
        type: 'sawtooth',
        vol: 0.035,
        attack: BEATS.slam * length * 0.9,
        len: BEATS.slam * length,
      },
      sfxBus,
    );
  sweep(
    at(BEATS.detail + 0.05),
    { freq: 200, end: 5000, vol: 0.12, attack: length * 0.14, len: length * 0.16 },
    sfxBus,
  );
  impact(at(BEATS.slam), 0.75);
  // после удара открытая квинта держится под именем
  for (const n of [root, root + 7, root + 12, root + 19])
    swell(
      at(BEATS.slam),
      { freq: noteToHz(n), type: 'sawtooth', vol: 0.04, attack: 0.02, len: length * 0.36 },
      sfxBus,
    );
  sweep(at(BEATS.leave), { freq: 3000, end: 300, vol: 0.1, attack: 0.1, len: length * 0.17 }, sfxBus);
  for (const [share, id, volume] of cues) cueAt(key, at(share), id, (volume ?? 1) * 0.75);
}

const MOTIF = [50, 57, 65, 64], // тема Сингулярности: ре, ля, фа, ми
  PREY: Cue[] = [
    [0.44, 'chomp'],
    [0.57, 'clang'],
    [0.7, 'demolishWindup'],
    [0.83, 'closed-up'],
    [0.96, 'recorded'],
  ],
  PREY_KEYS: LegendKey[] = ['eater', 'magnitude', 'architect', 'twins', 'keeper'],
  LETTERS = 13;

function abyssIntro(start: number, length: number) {
  const { sfxBus } = audio,
    at = (share: number) => start + share * length,
    span = (from: number, to: number) => (to - from) * length;
  // искра: одинокая высокая нота
  for (const n of [86, 93]) swell(at(0.02), { freq: noteToHz(n), vol: 0.05, attack: 0.5, len: 2.2 }, sfxBus);
  // бездна: гул всё ниже и шире, поверх бесконечный подъём
  for (const [n, vol] of [
    [26, 0.13],
    [38, 0.07],
    [45, 0.035],
  ])
    swell(
      at(ABYSS.wake * 0.7),
      {
        freq: noteToHz(n),
        type: n > 26 ? 'sawtooth' : 'sine',
        vol,
        attack: span(ABYSS.wake, 0.4),
        len: span(ABYSS.wake * 0.7, ABYSS.collapse),
      },
      sfxBus,
    );
  const climb = span(ABYSS.feast, ABYSS.collapse);
  for (let i = 0; i < 4; i++)
    swell(
      at(ABYSS.feast) + (i * climb) / 5,
      {
        freq: 90 * (1 + i * 0.5),
        end: 720 * (1 + i * 0.5),
        type: 'sawtooth',
        vol: 0.028,
        attack: climb * 0.3,
        len: climb * (1 - i / 5),
      },
      sfxBus,
    );
  sweep(
    at(0.3),
    { freq: 120, end: 7000, vol: 0.16, attack: span(0.3, 0.465), len: span(0.3, ABYSS.collapse) },
    sfxBus,
  );
  // мотив звучит издалека, пока падают боссы
  MOTIF.forEach((n, i) =>
    swell(
      at(0.12 + i * 0.045),
      { freq: noteToHz(n + 12), type: 'triangle', vol: 0.08, attack: 0.05, len: 1.8 },
      sfxBus,
    ),
  );
  const feast = span(ABYSS.feast, ABYSS.collapse - 0.03);
  PREY.forEach(([share, id], i) => {
    const t = at(ABYSS.feast) + share * feast;
    cueAt(PREY_KEYS[i], t - 0.35, id, 0.55);
    tone(t, 210 - i * 22, 'sine', 0.2, 0.5, 34, sfxBus); // проглочен
  });
  // тишина до взрыва, и он сам: удар, хор на мотиве, осыпающийся звон
  const boom = at(ABYSS.blast);
  impact(boom, 1);
  tone(boom, 48, 'sine', 0.24, 3.4, 23, sfxBus);
  sweep(boom, { freq: 5000, end: 200, vol: 0.2, attack: 0.01, len: 2.8 }, sfxBus);
  const choir = span(ABYSS.blast, ABYSS.swallow);
  for (const n of [38, 45, 53, 57, 64])
    for (const detune of [0.996, 1.004])
      swell(
        boom + 0.05,
        { freq: noteToHz(n) * detune, type: 'sawtooth', vol: 0.021, attack: 0.25, len: choir },
        sfxBus,
      );
  MOTIF.forEach((n, i) => {
    const t = boom + 0.35 + i * 0.42;
    for (const octave of [0, 12])
      swell(
        t,
        { freq: noteToHz(n + octave), type: 'square', vol: 0.045, attack: 0.02, len: i === 3 ? 2.4 : 0.6 },
        sfxBus,
      );
    tone(t, 90, 'sine', 0.16, 0.4, 36, sfxBus);
  });
  // буквы встают на места, потом по одной падают внутрь
  for (let i = 0; i < LETTERS; i++) {
    tone(
      at(ABYSS.name) + 0.35 + i * 0.075,
      noteToHz([74, 77, 81, 88][i % 4]),
      'triangle',
      0.05,
      0.14,
      0,
      sfxBus,
    );
    tone(
      at(ABYSS.swallow) + 0.2 + i * 0.09,
      noteToHz(88 - i * 3),
      'sine',
      0.08,
      0.2,
      noteToHz(60 - i * 2),
      sfxBus,
    );
  }
  cueAt('singularity', at(ABYSS.swallow), 'inhale', 0.7);
  cueAt('singularity', at(ABYSS.leave) + 0.1, 'gulp', 0.8);
  sweep(at(ABYSS.leave), { freq: 2400, end: 160, vol: 0.12, attack: 0.2, len: span(ABYSS.leave, 1) }, sfxBus);
}

const LEAD_SECONDS = 0.03,
  FADE_SECONDS = 0.12;

export function playIntro(key: LegendKey) {
  if (!audio.ctx) return;
  const start = audio.ctx.currentTime + LEAD_SECONDS,
    length = LEGEND_INTRO_MS[key] / 1000;
  inLegendBus(() => {
    bus = through(1, audio.sfxBus, () => {
      if (key === 'singularity') abyssIntro(start, length);
      else bossIntro(key, start, length);
    });
  });
}

// Дослушал: хвосты дозвучат сами. Пропустил: стихает быстро, иначе удар догонит уже в бою
export function stopIntro(isSkipped: boolean) {
  if (bus && isSkipped && audio.ctx) bus.gain.setTargetAtTime(0, audio.ctx.currentTime, FADE_SECONDS);
  bus = null;
}
