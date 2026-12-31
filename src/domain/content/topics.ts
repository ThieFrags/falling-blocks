/** темы режима «Вопросы» */
import type { Topic } from '../types';
import { keys } from '../common/utils';
import { NATURE } from './questions/nature';
import { QUESTIONS_HARD } from './questions/questions-hard';
import { QUESTIONS_JAVASCRIPT } from './questions/questions-javascript';
import { RECIPES } from './recipes';

// Чтобы добавить тему, достаточно записи здесь: она появится на экране режима и в случайном выборе.
const topics = {
  nature: {
    name: 'Природа',
    info: 'нормально',
    stars: 3,
    theme: 'jungle',
    track: 'jungle',
    music: 'джунгли',
    pool: NATURE,
    title: 'Природа',
  },
  craft: {
    name: 'Крафт',
    info: 'сложно',
    stars: 3,
    theme: 'cave',
    track: 'mine',
    music: 'пещера',
    pool: RECIPES,
    title: 'Крафт',
  },
  javascript: {
    name: 'JavaScript',
    info: 'сложно',
    stars: 3,
    theme: 'editor',
    track: 'retro',
    music: '8-бит',
    pool: QUESTIONS_JAVASCRIPT,
    title: 'JavaScript',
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
} satisfies Record<string, Topic>;
export const TOPICS: Record<keyof typeof topics, Topic> = topics;
export const TOPIC_KEYS = keys(TOPICS);

// тема выпадает один раз на партию
export const RANDOM_TOPIC = {
  name: 'Случайная тема',
  info: 'выпадет на старте',
  theme: 'arena',
  music: 'по теме',
} as const;
