/** темы вопросов: общие для «Вопросов», «Ритмики» и боёв, по ним же спрашивает викторина рогалика */
import type { Topic } from '../types';
import { keys } from '../common/utils';
import { NATURE } from './questions/nature';
import { QUESTIONS_HARD } from './questions/questions-hard';
import { QUESTIONS_JAVASCRIPT } from './questions/questions-javascript';
import { RECIPES } from './recipes';

// Чтобы добавить тему, достаточно записи здесь: она появится во всех режимах и в случайном выборе.
// Вид и музыка темы работают в «Вопросах», у других режимов они свои.
const topics = {
  nature: {
    name: 'Природа',
    info: 'нормально',
    stars: 3,
    theme: 'jungle',
    track: 'jungle',
    music: 'джунгли',
    pool: Object.values(NATURE).flat(),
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
