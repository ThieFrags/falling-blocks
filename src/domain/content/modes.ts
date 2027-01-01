/** режимы игры: карточки главного меню */
import type { Mode } from '../types';
import { plural } from '../common/utils';
import { LEGEND_FLOORS, RUN_FLOORS } from '../config/modes/rogue-floors';

// У каждого режима своя музыка (audio/music/tracks) и вид (canvas/scenery/themes).
// Вопросы есть только в режиме quiz: о чём спрашивают, какой вид и музыка, решает тема из content/topics.
const modes = {
  classic: {
    name: 'Классика',
    info: 'только фигуры и ряды',
    isPure: true,
    theme: 'city',
    track: 'retro',
    music: '8-бит',
  },
  quiz: {
    name: 'Вопросы',
    info: 'замки на фигурах',
    theme: 'jungle',
    track: 'jungle',
    music: 'у каждой темы своя',
  },
  rhythm: {
    name: 'Ритмика',
    info: 'всё в такт музыке',
    theme: 'club',
    track: 'rhythm',
    music: 'техно',
  },
  boss: {
    name: 'Битва с боссом',
    info: 'семь обычных боссов и шесть легендарных',
    theme: 'circus',
    track: 'circus',
    music: 'у всех своя',
  },
  rogue: {
    name: 'Рогалик',
    info: `забег на ${plural(RUN_FLOORS + LEGEND_FLOORS, 'этаж', 'этажа', 'этажей')}`,
    theme: 'tower',
    track: 'retro',
    music: 'разная',
  },
  climb: {
    name: 'Подъём',
    info: 'рогалик с прокачкой',
    theme: 'peak',
    track: 'boss',
    music: 'разная',
  },
} satisfies Record<string, Mode>;
export const MODES: Record<keyof typeof modes, Mode> = modes;
