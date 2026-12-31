/** «Природа»: вопросы 5–9 классов вместе */
import type { Question } from '../../types';
import { QUESTIONS_NATURE_5_6 } from './questions-nature-5-6';
import { QUESTIONS_NATURE_7 } from './questions-nature-7';
import { QUESTIONS_NATURE_8_9 } from './questions-nature-8-9';

export const NATURE: Question[] = [...QUESTIONS_NATURE_5_6, ...QUESTIONS_NATURE_7, ...QUESTIONS_NATURE_8_9];
