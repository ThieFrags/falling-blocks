/** контекст и простые звуки */
import { settings } from '../../domain/state/state';
import { limitOutput } from './output/limit-output';
import { audio } from './state';

export const noteToHz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// шины и шум; ctx отдельно: стенд боссов подставляет сюда запись в память
export function connectBuses(ctx: AudioContext) {
  audio.ctx = ctx;
  audio.mix = ctx.createGain();
  audio.mix.connect(ctx.destination);
  audio.musicBus = ctx.createGain();
  audio.filter = ctx.createBiquadFilter();
  audio.filter.type = 'lowpass';
  audio.filter.frequency.value = 20000;
  audio.musicBus.connect(audio.filter);
  audio.filter.connect(audio.mix);
  audio.sfxBus = ctx.createGain();
  audio.sfxBus.connect(audio.mix);
  audio.noise = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = audio.noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

export function initAudio() {
  const A = window.AudioContext;
  if (!A) return;
  if (!audio.ctx) {
    const ctx = new A();
    connectBuses(ctx);
    void limitOutput(ctx, audio.mix);
  }
  applyVolumes();
  if (audio.ctx!.state === 'suspended') audio.ctx!.resume();
}

export function applyVolumes() {
  if (!audio.ctx) return;
  audio.musicBus.gain.value = settings.music ? settings.musicVolume : 0;
  audio.sfxBus.gain.value = settings.sounds ? 0.8 : 0;
}

// звук вызывают только при живом audio.ctx, это проверяет тот, кто играет
export function env(t: number, vol: number, len: number, bus: AudioNode = audio.musicBus) {
  const g = audio.ctx!.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  g.connect(bus);
  return g;
}

export function tone(
  t: number,
  f: number,
  type: OscillatorType,
  vol: number,
  len: number,
  end?: number,
  bus?: AudioNode,
) {
  const o = audio.ctx!.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (end) o.frequency.exponentialRampToValueAtTime(end, t + len);
  o.connect(env(t, vol, len, bus));
  o.start(t);
  o.stop(t + len);
}

export function hiss(
  t: number,
  freq: number,
  vol: number,
  len: number,
  bus?: AudioNode,
  kind: BiquadFilterType = 'highpass',
) {
  const n = audio.ctx!.createBufferSource(),
    f = audio.ctx!.createBiquadFilter();
  n.buffer = audio.noise;
  f.type = kind;
  f.frequency.value = freq;
  n.connect(f);
  f.connect(env(t, vol, len, bus));
  n.start(t);
  n.stop(t + len);
}
