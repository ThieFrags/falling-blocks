/** звук для окон и эффектов */
import type { ThrowKind, VoiceMood } from '../../domain/types';
import type { SoundCue } from '../../domain/events/events';

export type EffectSound = 'fury' | 'laserCharge' | 'laserHit' | 'rainbow' | 'cart' | 'rewind' | 'tick';

export interface Calibration {
  tap(ms: number): boolean; // нажатие в момент event.timeStamp; false, если жать ещё рано
  cancel(): void;
}

// Окна и эффекты не знают, чем играется звук: динамик подключает composition.
// Логика этим не пользуется, у неё свой порт sound и события.
export interface Speaker {
  play(name: SoundCue | EffectSound): void;
  blast(rows: number): void;
  voice(mood: VoiceMood): void;
  item(kind: ThrowKind): void;
  pickaxe(delays: number[]): void; // удары через столько мс
  water(ms: number): void;
  setMusic(on: boolean): void;
  setSounds(on: boolean): void;
  setMusicVolume(volume: number): void;
  whySilent(): 'failed' | 'off' | null; // почему не слышно песню «Ритмики»
  calibrate(onListen: (left: number) => void, onDone: (delay: number | null) => void): Calibration | null;
}

export let speaker: Speaker;

// один раз при запуске, см. composition/create-game
export const connectSpeaker = (next: Speaker) => {
  speaker = next;
};
