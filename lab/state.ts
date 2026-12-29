/** что выбрано на стенде; уровень, ярость и помехи лежат в состоянии игры, как в настоящей партии */
import type { TrackKey } from '../src/domain/types';
import type { SoundId } from './sounds';

// с такта from по такт to включительно, счёт с нуля; from больше to: через конец круга в начало
export interface Loop {
  from: number;
  to: number;
}

interface LabState {
  track: TrackKey;
  isPlaying: boolean;
  loop: Loop | null; // null: весь круг
  loopGap: boolean; // тишина между повторами отрезка
  useVariant: boolean;
  combo: number; // «Ритмика»: от комбо зависят слои песни
  sound: SoundId | null; // последний нажатый звук
  soundAt: number; // когда нажали, по performance.now
}

export const lab: LabState = {
  track: 'circus',
  isPlaying: false,
  loop: null,
  loopGap: true,
  useVariant: false,
  combo: 0,
  sound: null,
  soundAt: 0,
};
