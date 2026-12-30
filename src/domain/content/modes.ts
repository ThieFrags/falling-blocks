/** режимы игры: карточки главного меню */
import type { Mode } from '../types';
import { plural } from '../common/utils';
import { DIFFICULTY_KEYS } from '../config/shared/difficulty-levels';
import { RUN_FLOORS } from '../config/modes/rogue-floors';

// У каждого режима своя музыка (audio/music/tracks) и вид (canvas/scenery/themes).
// О чём спрашивают, решает тема: content/topics. В «Вопросах» вид и музыка тоже от неё.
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
    themeWithQuestions: 'arena',
    track: 'rhythm',
    music: 'техно',
  },
  boss: {
    name: 'Битва с боссом',
    info: `семь боссов, ${plural(DIFFICULTY_KEYS.length, 'сложность', 'сложности', 'сложностей')}`,
    theme: 'circus',
    track: 'circus',
    music: 'у всех своя',
  },
  rogue: {
    name: 'Рогалик',
    info: `забег на ${plural(RUN_FLOORS, 'этаж', 'этажа', 'этажей')}`,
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
