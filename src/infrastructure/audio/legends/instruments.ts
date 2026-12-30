/** плавные звуки для боссов: у tone и hiss начало всегда резкое */
import { audio } from '../state';

const SILENCE = 0.0001; // экспонента не умеет приходить в ноль

function swellGain(t: number, vol: number, attack: number, len: number, bus: AudioNode) {
  const g = audio.ctx!.createGain();
  g.gain.setValueAtTime(SILENCE, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(SILENCE, t + len);
  g.connect(bus);
  return g;
}

export interface Swell {
  freq: number;
  end?: number; // куда съедет частота
  type?: OscillatorType;
  vol: number;
  attack: number; // за сколько секунд нарастает
  len: number; // вся длина вместе с нарастанием
}

export function swell(
  t: number,
  { freq, end, type = 'sine', vol, attack, len }: Swell,
  bus: AudioNode = audio.musicBus,
) {
  const o = audio.ctx!.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (end) o.frequency.exponentialRampToValueAtTime(end, t + len);
  o.connect(swellGain(t, vol, attack, len, bus));
  o.start(t);
  o.stop(t + len);
}

// шум, который проезжает по частотам: ветер, скрежет, вдох
export function sweep(
  t: number,
  { freq, end = freq, vol, attack, len }: Omit<Swell, 'type'>,
  bus: AudioNode = audio.musicBus,
  kind: BiquadFilterType = 'bandpass',
) {
  const n = audio.ctx!.createBufferSource(),
    f = audio.ctx!.createBiquadFilter();
  n.buffer = audio.noise;
  n.loop = true;
  f.type = kind;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(end, t + len);
  n.connect(f);
  f.connect(swellGain(t, vol, attack, len, bus));
  n.start(t);
  n.stop(t + len);
}
