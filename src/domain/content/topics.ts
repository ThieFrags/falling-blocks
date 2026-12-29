/** темы вопросов: общие для «Вопросов», «Ритмики» и боёв, по ним же спрашивает викторина рогалика */
import type { Topic } from '../types';
import { keys } from '../common/utils';
import { QUESTIONS_HARD } from './questions/questions-hard';
import { QUESTIONS_NATURE_46 } from './questions/questions-nature-46';
import { QUESTIONS_NATURE_7 } from './questions/questions-nature-7';
import { RECIPES } from './recipes';

// Чтобы добавить тему, достаточно записи здесь: она появится во всех режимах и в случайном выборе.
// Вид и музыка темы работают в «Вопросах», у других режимов они свои.
const topics = {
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
    title: 'Крафт',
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
