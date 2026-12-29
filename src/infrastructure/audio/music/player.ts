/** фоновая музыка и громкость */
import { game, settings } from '../../../domain/state/state';
import { hasCurse, isEnraged } from '../../../domain/rules/boss';
import { BOSS_TRACKS } from './boss-tracks';
import { audio } from '../state';
import { applyVolumes, initAudio } from '../synth';
import { TRACKS } from './tracks';

const TICK_MS = 25, // как часто готовим ноты
  AHEAD_SECONDS = 0.12, // и на сколько вперёд
  START_DELAY_SECONDS = 0.05,
  MAX_BPM = 190,
  BPM_PER_LEVEL = 4;

export const STEPS = 128; // шестнадцатых в круге

// срез высоких частот, Гц: под водой и в темноте музыка глуше
const FILTER_HZ = { ink: 420, lamp: 1500, open: 20000 };

// насколько быстрее музыка, когда босс в ярости и когда попал микрофон
const RAGE_TEMPO = 1.1,
  MIC_TEMPO = 1.3;

// планировщик фоновой музыки
export function startMusicLoop() {
  setInterval(() => {
    const track = TRACKS[audio.track] ?? BOSS_TRACKS[audio.track],
      playing = ['play', 'quiz', 'aim', 'choice'].includes(game.state);
    if (!audio.ctx || !settings.music || !track || !playing) {
      audio.nextAt = 0;
      return;
    }
    const [bpm, playStep] = track;
    const dur = 60 / Math.min(MAX_BPM, (bpm + (game.level - 1) * BPM_PER_LEVEL) * tempoBoost()) / 4; // шестнадцатая; темп растёт с уровнем
    audio.filter.frequency.value = hasCurse('ink')
      ? FILTER_HZ.ink
      : hasCurse('lamp')
        ? FILTER_HZ.lamp
        : FILTER_HZ.open;
    if (audio.nextAt < audio.ctx.currentTime) audio.nextAt = audio.ctx.currentTime + START_DELAY_SECONDS;
    while (audio.nextAt < audio.ctx.currentTime + AHEAD_SECONDS) {
      const i = audio.step % STEPS;
      playStep(audio.nextAt, hasCurse('vinyl') ? STEPS - 1 - i : i, dur, isEnraged());
      audio.step++;
      audio.nextAt += dur;
    }
  }, TICK_MS);
}

// в ярости босс играет быстрее, а микрофон разгоняет всё
export const tempoBoost = () => (isEnraged() ? RAGE_TEMPO : 1) * (hasCurse('mic') ? MIC_TEMPO : 1);

export function setMusic(on: boolean) {
  settings.music = on;
  if (on && game.state !== 'idle') initAudio();
  applyVolumes();
}

export function setSounds(on: boolean) {
  settings.sounds = on;
  applyVolumes();
}

export function setMusicVolume(v: number) {
  settings.musicVolume = v;
  applyVolumes();
}
