/** фоновая музыка и громкость */
import { game, settings } from '../../domain/state/state';
import { hasCurse, isEnraged } from '../../domain/rules/boss';
import { BOSS_TRACKS } from './boss-tracks';
import { audio } from './state';
import { applyVolumes, initAudio } from './synth';
import { TRACKS } from './tracks';

// планировщик фоновой музыки: каждые 25 мс готовит ноты на 120 мс вперёд
export function startMusicLoop() {
  setInterval(() => {
    const track = TRACKS[audio.track] ?? BOSS_TRACKS[audio.track],
      playing = ['play', 'quiz', 'aim', 'choice'].includes(game.state);
    if (!audio.ctx || !settings.music || !track || !playing) {
      audio.nextAt = 0;
      return;
    }
    const [bpm, playStep] = track;
    const dur = 60 / Math.min(190, (bpm + (game.level - 1) * 4) * tempoBoost()) / 4; // шестнадцатая; темп растёт с уровнем
    audio.filter.frequency.value = hasCurse('ink') ? 420 : hasCurse('lamp') ? 1500 : 20000; // под водой и в темноте глухо
    if (audio.nextAt < audio.ctx.currentTime) audio.nextAt = audio.ctx.currentTime + 0.05;
    while (audio.nextAt < audio.ctx.currentTime + 0.12) {
      const i = audio.step % 128;
      playStep(audio.nextAt, hasCurse('vinyl') ? 127 - i : i, dur, isEnraged());
      audio.step++;
      audio.nextAt += dur;
    }
  }, 25);
}

// в ярости босс играет быстрее, а микрофон разгоняет всё
export const tempoBoost = () => (isEnraged() ? 1.1 : 1) * (hasCurse('mic') ? 1.3 : 1);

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
