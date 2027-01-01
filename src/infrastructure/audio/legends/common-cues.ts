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
  tool: {
    name: 'Сувенир сработал',
    play(t) {
      tone(t, 520, 'square', 0.1, 0.08, 780, audio.sfxBus);
      hiss(t + 0.04, 2000, 0.16, 0.12, audio.sfxBus);
    },
  },
  blast: {
    name: 'Динамит взорвался',
    play(t) {
      tone(t, 130, 'sine', 0.5, 0.45, 32, audio.sfxBus);
      hiss(t, 900, 0.34, 0.35, audio.sfxBus, 'lowpass');
    },
  },
  flood: {
    name: 'Вода залила пустоты',
    play: t => hiss(t, 700, 0.3, 0.45, audio.sfxBus, 'lowpass'),
  },
  rewind: {
    name: 'Ход отмотан',
    play: t =>
      [88, 84, 81, 76, 72].forEach((n, k) =>
        tone(t + k * 0.06, noteToHz(n), 'triangle', 0.16, 0.12, 0, audio.sfxBus),
      ),
  },
  color: {
    name: 'Цвет ударил босса',
    play: t =>
      [72, 79, 84, 91].forEach((n, k) =>
        tone(t + k * 0.035, noteToHz(n), 'square', 0.07, 0.14, 0, audio.sfxBus),
      ),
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

const TOOL_CUES: Record<string, CommonCueId> = {
  tnt: 'blast',
  bucket: 'flood',
  jelly: 'flood',
  rewind: 'rewind',
};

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
    case 'tool':
      return play(TOOL_CUES[event.tool] ?? 'tool');
    case 'dimmed':
      return play('color');
    case 'phase':
    case 'rescued':
    case 'won':
    case 'lost':
      return play(event.kind);
  }
}
