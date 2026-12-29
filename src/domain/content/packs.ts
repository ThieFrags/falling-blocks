/** паки: вопросы, сложность, музыка, вид */
import type { Pack } from '../types';
import { plural } from '../common/utils';
import { DIFFICULTY_KEYS } from '../config/shared/difficulty-levels';
import { RUN_FLOORS } from '../config/modes/rogue-floors';
import { QUESTIONS_HARD } from './questions/questions-hard';
import { QUESTIONS_NATURE_46 } from './questions/questions-nature-46';
import { QUESTIONS_NATURE_7 } from './questions/questions-nature-7';
import { RECIPES } from './recipes';

// паки: у каждого своя сложность, музыка (audio/music/tracks) и вид (canvas/scenery/themes).
// pool есть только у паков с вопросами, rhythm: true включает ритм-режим
const packs = {
  classic: {
    name: 'Классика',
    info: 'без вопросов',
    stars: 0,
    theme: 'city',
    track: 'retro',
    music: '8-бит',
  },
  nature46: {
    name: 'Природа 4–6',
    info: 'нормально',
    stars: 2,
    theme: 'jungle',
    track: 'jungle',
    music: 'джунгли',
    pool: QUESTIONS_NATURE_46,
    title: 'Окружающий мир, 4–6 класс',
  },
  nature7: {
    name: 'Природа 7',
    info: 'сложно',
    stars: 3,
    theme: 'ocean',
    track: 'sea',
    music: 'океан',
    pool: QUESTIONS_NATURE_7,
    title: 'Окружающий мир, 7 класс',
  },
  craft: {
    name: 'Крафт',
    info: 'сложно',
    stars: 3,
    theme: 'cave',
    track: 'mine',
    music: 'пещера',
    pool: RECIPES,
  },
  hard: {
    name: 'Хардкор',
    info: 'кошмар',
    stars: 5,
    theme: 'castle',
    track: 'boss',
    music: 'босс',
    pool: QUESTIONS_HARD,
    title: 'Хардкор',
  },
  rhythm: {
    name: 'Ритм',
    info: 'всё в такт музыке',
    stars: 6,
    theme: 'club',
    track: 'rhythm',
    music: 'техно',
    rhythm: true,
  },
  rhythmq: {
    name: 'Ритм + вопросы',
    info: 'в такт и с вопросами',
    stars: 6,
    theme: 'arena',
    track: 'rhythm',
    music: 'техно',
    rhythm: true,
    pool: [...QUESTIONS_NATURE_46, ...QUESTIONS_NATURE_7],
    title: 'Окружающий мир',
  },
  boss: {
    name: 'Битва с боссом',
    info: `семь боссов, ${plural(DIFFICULTY_KEYS.length, 'сложность', 'сложности', 'сложностей')}`,
    stars: 4,
    theme: 'circus',
    track: 'circus',
    music: 'у всех своя',
    boss: true,
  },
  rogue: {
    name: 'Рогалик',
    info: `забег на ${plural(RUN_FLOORS, 'этаж', 'этажа', 'этажей')}`,
    stars: 4,
    theme: 'tower',
    track: 'retro',
    music: 'разная',
    rogue: true,
  },
  climb: {
    name: 'Подъём',
    info: 'рогалик с прокачкой',
    stars: 5,
    theme: 'peak',
    track: 'boss',
    music: 'разная',
    rogue: true,
    climb: true,
  },
} satisfies Record<string, Pack>;
export const PACKS: Record<keyof typeof packs, Pack> = packs;
export const isPackKey = (key: string): key is keyof typeof packs => key in packs;
