/** новые варианты мелодий и звуков, чтобы сравнить с теми, что в игре */
import type { TrackKey } from '../src/domain/types';
import type { Track } from '../src/infrastructure/audio/music/tracks';
import type { SoundId } from './sounds';

interface Variants {
  tracks: Partial<Record<Exclude<TrackKey, 'rhythm'>, Track>>; // песня «Ритмики» устроена иначе, её правят на месте
  sounds: Partial<Record<SoundId, () => void>>;
}

// Как только здесь что-то появится, на странице будет переключатель «Сейчас / Вариант».
// Функции те же, что в игре: мелодия из audio/music, звук из audio/sounds. Пример:
//
//   import { circus } from '../src/infrastructure/audio/music/boss-tracks';
//   import { audio } from '../src/infrastructure/audio/state';
//   import { noteToHz, tone } from '../src/infrastructure/audio/synth';
//
//   tracks: {
//     // последний такт: только бас
//     circus: [138, (t, i, dur, rage) =>
//       i < 112 ? circus(t, i, dur, rage) : i % 8 === 0 && tone(t, noteToHz(45), 'triangle', 1, 0.24)],
//   },
//   sounds: {
//     thud: () => tone(audio.ctx!.currentTime, 180, 'triangle', 0.7, 0.2, 35, audio.sfxBus),
//   },
//
// Вариант понравился: перенести функцию в игру вместо прежней, а отсюда убрать.
export const VARIANTS: Variants = { tracks: {}, sounds: {} };
