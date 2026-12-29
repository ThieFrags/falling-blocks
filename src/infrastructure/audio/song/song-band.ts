/** ансамбль ритм-паков на Tone.js */
// Модуль тяжёлый, поэтому его загружает song-player и только для ритм-паков.
// Из Tone.js берём классы, а не главный вход: тот сразу создаёт второй звуковой контекст.
import {
  Context,
  FeedbackDelay,
  Filter,
  Gain,
  MembraneSynth,
  MonoSynth,
  NoiseSynth,
  OfflineContext,
  PolySynth,
  Synth,
  WaveShaper,
  connect,
} from 'tone/build/esm/classes.js';
import 'tone/build/esm/core/clock/Transport.js';
import { getContext, setContext } from 'tone/build/esm/core/Global.js';
import type { LeadVoice } from '../../../domain/content/song';
import { BARS, BEATS, barInfo, hitsOf } from '../../../domain/content/song';
import { fillAudioGaps } from './firefox';
import { COUNT_IN } from './song-clock';

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
const STEPS = BEATS * 4; // шестнадцатых в такте

// Мягкий ограничитель: громкие места закругляет, а не режет. Компрессор браузера для этого не годится:
// в Firefox он втрое глушит бочку, а в Chromium почти не трогает.
const DRIVE = 2;
const soften = (x: number) => Math.tanh(x * DRIVE);

// Всё громкое попадает ровно в удар, между ударами только тихое: так песню легко играть на слух.
function createBand(output: AudioNode, only?: 'click') {
  const master = new Gain(1);
  const glue = new WaveShaper(soften, 4096);
  master.connect(new Gain(0.55).connect(glue));
  const level = new Gain(0.95);
  glue.connect(level);
  connect(level, output);

  // бас и подклад приседают на каждом ударе, поэтому бочку всегда слышно
  const duck = new Gain(1).connect(master);
  const echo = new FeedbackDelay({ delayTime: 0.3, feedback: 0.32, wet: 1 }).connect(
    new Gain(0.22).connect(master),
  );
  const drum = (decay: number, volume: number, type: 'highpass' | 'bandpass', frequency: number) =>
    new NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay, sustain: 0, release: 0.02 },
      volume,
    }).connect(new Filter({ type, frequency, Q: type === 'bandpass' ? 0.8 : 0.5 }).connect(master));

  const kick = new MembraneSynth({
    pitchDecay: 0.035,
    octaves: 6,
    envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.05 },
    volume: -1,
  }).connect(master);
  const click = new Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.001, decay: 0.03, sustain: 0, release: 0.01 },
    volume: -9,
  }).connect(master);
  const clap = drum(0.14, -7, 'bandpass', 1700);
  const hat = drum(0.035, -17, 'highpass', 8500);
  const crash = drum(1.3, -17, 'highpass', 5000);
  const bass = new MonoSynth({
    oscillator: { type: 'sawtooth' },
    filter: { Q: 2, type: 'lowpass' },
    envelope: { attack: 0.004, decay: 0.2, sustain: 0.45, release: 0.06 },
    filterEnvelope: {
      attack: 0.004,
      decay: 0.16,
      sustain: 0.25,
      release: 0.1,
      baseFrequency: 110,
      octaves: 3,
    },
    volume: -9,
  }).connect(duck);
  const pad = new PolySynth(Synth, {
    oscillator: { type: 'fatsawtooth', count: 2, spread: 22 },
    envelope: { attack: 0.12, decay: 0.3, sustain: 0.7, release: 0.5 },
    volume: -25,
  }).connect(new Filter({ type: 'lowpass', frequency: 1500 }).connect(duck));
  const voice = (type: LeadVoice, volume: number) => {
    const synth = new Synth({
      oscillator: { type: `fat${type}`, count: 2, spread: 14 },
      envelope: { attack: 0.005, decay: 0.18, sustain: 0.35, release: 0.14 },
      volume,
    });
    return synth.connect(master).connect(echo);
  };
  const leads = {
    square: voice('square', -17),
    triangle: voice('triangle', -9),
    sawtooth: voice('sawtooth', -18),
  };
  const sparkle = new Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.08 },
    volume: -17,
  })
    .connect(master)
    .connect(echo);
  const shine = new Synth({
    oscillator: { type: 'square' },
    envelope: { attack: 0.002, decay: 0.14, sustain: 0.1, release: 0.1 },
    volume: -25,
  }).connect(echo);

  return {
    mute(time: number) {
      master.gain.cancelScheduledValues(time);
      master.gain.setTargetAtTime(0, time, 0.015);
    },
    unmute(time: number) {
      master.gain.cancelScheduledValues(time);
      master.gain.setValueAtTime(1, time);
    },
    count(t: number, first: boolean) {
      click.triggerAttackRelease(first ? 1800 : 1300, 0.03, t, 1);
    },
    // step: шестнадцатая от начала песни, len: её длина в секундах, layers: сколько слоёв открыло комбо
    play(t: number, step: number, len: number, layers: number) {
      const { section, cycle, bar, root, mode, up } = barInfo(Math.floor(step / STEPS));
      const cell = step % STEPS;
      const beat = cell / 4;
      const hit = hitsOf(section).indexOf(beat);
      const quarter = len * 4;

      if (hit >= 0) click.triggerAttackRelease(1100, 0.03, t, 0.6);
      if (only) return;

      const chord = [0, mode === 'min' ? 3 : 4, 7, 12];
      if (hit >= 0) {
        kick.triggerAttackRelease(49, 0.25, t, 1);
        duck.gain.cancelScheduledValues(t);
        duck.gain.setValueAtTime(0.3, t);
        duck.gain.linearRampToValueAtTime(1, t + Math.min(0.24, quarter / 2));
        const length = section.pat[hit] * quarter;
        bass.triggerAttackRelease(hz(root), Math.min(length, quarter) * 0.8, t, 1);
        const note = section.lead?.[bar][hit];
        if (note) {
          leads[section.voice].triggerAttackRelease(hz(note + up), length * 0.7, t, 0.9);
          if (layers > 2 || cycle > 0) shine.triggerAttackRelease(hz(note + up + 12), length * 0.4, t, 0.8);
        }
      } else if (cell % 2 === 0) bass.triggerAttackRelease(hz(root + 12), len * 1.4, t, 0.3);

      // хлопок на вторую и четвёртую долю: громкий, если там удар
      if (cell === 4 || cell === 12) clap.triggerAttackRelease(0.1, t, hit >= 0 ? 1 : 0.25);
      // короткая дробь перед новой частью
      else if (bar === BARS - 1 && cell > 12) clap.triggerAttackRelease(0.05, t, 0.06 * (cell - 11));
      // тарелочки ведут по восьмым, с комбо по шестнадцатым
      if (cell % 2 === 0) hat.triggerAttackRelease(0.03, t, cell % 4 === 2 ? 0.8 : 0.4);
      else if (layers > 0) hat.triggerAttackRelease(0.02, t, 0.22);

      if (cell === 0) {
        if (bar === 0) crash.triggerAttackRelease(1, t, 0.8);
        const notes = chord.map(n => hz(root + 24 + n));
        pad.triggerAttackRelease(notes, quarter * 3.6, t, layers > 0 ? 1 : 0.6);
      }
      if (layers > 1)
        sparkle.triggerAttackRelease(
          hz(root + 36 + chord[(cell * 3) % 4] + (cell % 8 > 3 ? 12 : 0)),
          len,
          t,
          0.5,
        );
    },
  };
}

// Планировщик: Transport ставит шестнадцатые заранее, на 0,2 с вперёд, поэтому долгий кадр песню не сбивает.
function schedule(band: ReturnType<typeof createBand>) {
  const context = getContext();
  const { transport } = context;
  let firstBar = 0;
  let step = 0;
  let tempo = 120;
  let layers = 0;

  transport.scheduleRepeat(time => {
    const n = step++ - COUNT_IN * 4;
    if (n % STEPS === 0) transport.bpm.setValueAtTime(tempo, time); // темп меняется только на границе такта
    // Страница замерла дольше запаса: место этой ноты уже прошло. Все опоздавшие встали бы в один момент,
    // а Tone.js на это падает, поэтому пропускаем их и продолжаем с той, что ещё впереди.
    if (time < context.rawContext.currentTime) return;
    const len = 60 / tempo / 4;
    if (n < 0) {
      if (n % 4 === 0) band.count(time, n === -STEPS);
    } else band.play(time, firstBar * STEPS + n, len, layers);
  }, '16n');

  return {
    start(bar: number, bpm: number, time: number) {
      firstBar = bar;
      step = 0;
      tempo = bpm;
      transport.position = 0;
      transport.bpm.cancelScheduledValues(0);
      transport.bpm.setValueAtTime(bpm, 0);
      transport.start(time, 0);
    },
    setTempo: (bpm: number) => void (tempo = bpm),
    setLayers: (n: number) => void (layers = n),
    position: (time: number) =>
      transport.getTicksAtTime(Math.max(0, time)) / transport.PPQ - COUNT_IN + firstBar * BEATS,
    bpmAt: (time: number) => transport.bpm.getValueAtTime(time),
    stop: (time: number) => void transport.stop(time),
  };
}

const AHEAD_SECONDS = 0.2, // на сколько вперёд ставим ноты
  UPDATE_SECONDS = 0.03, // как часто: почти каждый кадр, чтобы запаса хватало на подвисания
  START_DELAY_SECONDS = 0.05; // раньше планировщик уже не успеет

export function createSong(ctx: AudioContext, output: AudioNode) {
  fillAudioGaps(ctx);
  // Обычный таймер вместо фонового Worker: если браузер или расширение его глушит, песня молчит без единой ошибки.
  const context = new Context({ context: ctx, clockSource: 'timeout', lookAhead: AHEAD_SECONDS });
  context.updateInterval = UPDATE_SECONDS;
  setContext(context);
  const band = createBand(output);
  const song = schedule(band);
  return {
    ...song,
    start(bar: number, bpm: number) {
      const time = getContext().now() + START_DELAY_SECONDS;
      band.unmute(time);
      song.start(bar, bpm, time);
    },
    stop() {
      band.mute(ctx.currentTime); // уже поставленные ноты не должны доигрывать на паузе
      song.stop(getContext().now());
    },
  };
}

// песня в виде записи, без колонок: для проверки сетки и громкости
export async function renderSong(seconds: number, bpm: number, only?: 'click', layers = 0) {
  const live = getContext();
  const offline = new OfflineContext(1, seconds, 44100);
  setContext(offline);
  const song = schedule(createBand(offline.rawContext.destination as unknown as AudioNode, only));
  song.setLayers(layers);
  song.start(0, bpm, 0);
  const buffer = await offline.render();
  setContext(live);
  return buffer.getChannelData(0);
}
