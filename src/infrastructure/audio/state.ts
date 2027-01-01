/** звуковой контекст и фоновая музыка */
import type { TrackKey } from '../../domain/types';

export interface AudioState {
  ctx: AudioContext | null;
  // остальное появляется вместе с ctx, поэтому проверять достаточно его
  musicBus: GainNode;
  filter: BiquadFilterNode;
  sfxBus: GainNode;
  mix: GainNode; // музыка и звуки вместе, до ограничителя
  noise: AudioBuffer;
  track: TrackKey;
  step: number;
  nextAt: number;
}

// звук
export const audio: AudioState = {
  ctx: null,
  // эти пять создаёт initAudio вместе с ctx
  musicBus: null as unknown as GainNode,
  filter: null as unknown as BiquadFilterNode,
  sfxBus: null as unknown as GainNode,
  mix: null as unknown as GainNode,
  noise: null as unknown as AudioBuffer,
  track: 'jungle',
  step: 0,
  nextAt: 0,
};
