/** «Природа» по классам. Тема берёт все вопросы, викторина рогалика поднимается от младших к старшим */
import type { Question } from '../../types';
import { QUESTIONS_NATURE_5_6 } from './questions-nature-5-6';
import { QUESTIONS_NATURE_7 } from './questions-nature-7';
import { QUESTIONS_NATURE_8_9 } from './questions-nature-8-9';

const nature = {
  grades5to6: QUESTIONS_NATURE_5_6,
  grade7: QUESTIONS_NATURE_7,
  grades8to9: QUESTIONS_NATURE_8_9,
} satisfies Record<string, Question[]>;
export const NATURE: Record<keyof typeof nature, Question[]> = nature;
