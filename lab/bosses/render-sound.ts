/** Запись звука босса в память, без колонок: для замеров громкости и проверок. */
import type { LegendKey } from '../../src/domain/types';
import { LEGEND_INTRO_MS } from '../../src/domain/config/modes/legend-match';
import { settings } from '../../src/domain/state/state';
import { playIntro } from '../../src/infrastructure/audio/legends/intro-sounds';
import { STEPS, cuesOf, stepSeconds } from '../../src/infrastructure/audio/legends/legend-player';
import { audio } from '../../src/infrastructure/audio/state';
import { applyVolumes, connectBuses } from '../../src/infrastructure/audio/synth';
import { ROSTER } from './roster';

const SAMPLE_RATE = 44_100,
  LEAD_SECONDS = 0.05,
  TAIL_SECONDS = 2.5; // музыка и звуки успевают стихнуть

async function render(seconds: number, schedule: (t: number) => void) {
  const saved = { ...audio },
    { music, sounds } = settings,
    ctx = new OfflineAudioContext(1, Math.ceil(SAMPLE_RATE * (seconds + TAIL_SECONDS)), SAMPLE_RATE);
  Object.assign(settings, { music: true, sounds: true });
  try {
    connectBuses(ctx as unknown as AudioContext); // нужны только методы, общие для обоих
    applyVolumes();
    schedule(LEAD_SECONDS);
  } finally {
    Object.assign(audio, saved);
    Object.assign(settings, { music, sounds });
  }
  return (await ctx.startRendering()).getChannelData(0);
}

const soundOf = (key: string) => ROSTER.find(({ legend }) => legend.key === key)!.sound;

export const phasesOf = (key: string) =>
  ROSTER.find(({ legend }) => legend.key === key)!.legend.phases.length;
export const cueIds = (key: string) => Object.keys(cuesOf(soundOf(key)));

// один круг музыки фазы
export function renderMusic(key: string, phase: number, tension: number) {
  const sound = soundOf(key),
    dur = stepSeconds(sound, phase);
  return render(STEPS * dur, start => {
    for (let i = 0; i < STEPS; i++) sound.step({ t: start + i * dur, i, dur, phase, tension });
  });
}

export const renderCue = (key: string, id: string, power = 1) =>
  render(TAIL_SECONDS, t => cuesOf(soundOf(key))[id].play(t, power));

// заставка перед боем
export const renderIntro = (key: LegendKey) => render(LEGEND_INTRO_MS[key] / 1000, () => playIntro(key));

export const peakOf = (samples: Float32Array) => samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
