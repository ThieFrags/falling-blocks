/** звуки, общие для боёв с легендарными боссами */
import type { CommonEvent } from '../../../domain/arena/battle';
import { audio } from '../state';
import { hiss, noteToHz, tone } from '../synth';
import type { LegendCue, PlayCue } from './legend-sound';

const MAX_LINES = 4; // длиннее перебора не бывает

const cues = {
  lock: {
    name: 'Фигура легла',
    play: t => tone(t, 190, 'triangle', 0.22, 0.07, 110, audio.sfxBus),
  },
  slam: {
    name: 'Сброс фигуры',
    play(t) {
      tone(t, 170, 'triangle', 0.4, 0.14, 45, audio.sfxBus);
      hiss(t, 800, 0.22, 0.1, audio.sfxBus, 'lowpass');
    },
  },
  clear: {
    name: 'Ряды собраны',
    play(t, power) {
      hiss(t, 1600, 0.25, 0.3, audio.sfxBus, 'lowpass');
      [69, 73, 76, 81, 85, 88]
        .slice(0, 2 + Math.min(MAX_LINES, power))
        .forEach((n, k) => tone(t + 0.05 + k * 0.06, noteToHz(n), 'triangle', 0.2, 0.22, 0, audio.sfxBus));
    },
  },
  hurt: {
    name: 'Боссу больно',
    play(t) {
      tone(t, 320, 'sawtooth', 0.14, 0.16, 120, audio.sfxBus);
      hiss(t, 2400, 0.12, 0.07, audio.sfxBus);
    },
  },
  phase: {
    name: 'Новая фаза',
    play(t) {
      tone(t, 110, 'sine', 0.45, 1.1, 32, audio.sfxBus);
      for (const n of [45, 51, 57])
        tone(t, noteToHz(n), 'sawtooth', 0.07, 1.1, noteToHz(n - 5), audio.sfxBus);
    },
  },
  rescued: {
    name: 'Поле очищено',
    play: t => tone(t, 240, 'triangle', 0.35, 0.4, 960, audio.sfxBus),
  },
  won: {
    name: 'Победа',
    play: t =>
      [60, 64, 67, 72, 76, 79, 84].forEach((n, k) =>
        tone(t + 0.3 + k * 0.1, noteToHz(n), 'triangle', 0.26, 0.45, 0, audio.sfxBus),
      ),
  },
  lost: {
    name: 'Поражение',
    play(t) {
      tone(t, 95, 'sine', 0.45, 1.4, 26, audio.sfxBus);
      for (const n of [45, 48, 51])
        tone(t + 0.1, noteToHz(n), 'sawtooth', 0.08, 2.4, noteToHz(n - 10), audio.sfxBus);
    },
  },
} satisfies Record<string, LegendCue>;

export type CommonCueId = keyof typeof cues;
export const COMMON_CUES: Record<CommonCueId, LegendCue> = cues;

// своих событий босса здесь нет, они проходят мимо
export function reactCommon(event: CommonEvent, play: PlayCue) {
  switch (event.kind) {
    case 'slammed':
      return play('slam');
    case 'locked':
      return play('lock');
    case 'cleared':
      return play('clear', { power: event.lines });
    case 'damaged':
      return play('hurt');
    case 'phase':
    case 'rescued':
    case 'won':
    case 'lost':
      return play(event.kind);
  }
}
