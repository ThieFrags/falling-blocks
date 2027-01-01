/** Запись звуков игры в память, без колонок: для замеров громкости и проверок. */
import { settings } from '../src/domain/state/state';
import { limitOutput } from '../src/infrastructure/audio/output/limit-output';
import { audio } from '../src/infrastructure/audio/state';
import { applyVolumes, connectBuses } from '../src/infrastructure/audio/synth';

const SAMPLE_RATE = 44_100;

interface RecordOptions {
  seconds: number;
  volume?: number; // громкость музыки, от 0 до 1; без неё та, что в настройках
  limited?: boolean; // true: то, что уходит в колонки; false: сумма до ограничителя, по ней видно перегрузку
}

export async function record(
  { seconds, volume = settings.musicVolume, limited = false }: RecordOptions,
  play: () => void,
) {
  const saved = { ...audio },
    { music, sounds, musicVolume } = settings,
    ctx = new OfflineAudioContext(1, Math.ceil(SAMPLE_RATE * seconds), SAMPLE_RATE);
  let mix: AudioNode;
  Object.assign(settings, { music: true, sounds: true, musicVolume: volume });
  try {
    connectBuses(ctx as unknown as AudioContext); // нужны только методы, общие для обоих
    applyVolumes();
    ({ mix } = audio);
    play();
  } finally {
    Object.assign(audio, saved);
    Object.assign(settings, { music, sounds, musicVolume });
  }
  if (limited) await limitOutput(ctx, mix);
  return (await ctx.startRendering()).getChannelData(0);
}

export const peakOf = (samples: Float32Array) => samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
