/** чего стоит пропущенный вопрос */
import { plural } from '../common/utils';
import { SKIP_PENALTY } from '../config/modes/quiz-questions';
import { quiz } from '../state/state';

// сколько рядов поднимет следующий пропуск: чем больше подряд, тем больше
export const skipRows = () => SKIP_PENALTY.rows[Math.min(quiz.skipsInRow, SKIP_PENALTY.rows.length - 1)];

// надпись на знаке: с каждым пропуском подряд злее
const SKIP_TITLES = ['Аболтус! Вопрос пропущен', 'Опять? Аболтус!', 'Аболтус пропускает все вопросы'];
export const skipTitle = () => SKIP_TITLES[Math.min(quiz.skipsInRow, SKIP_TITLES.length - 1)];

// предупреждение под замком
export const skipWarning = () =>
  `Пропустишь: ${plural(skipRows(), 'ряд', 'ряда', 'рядов')} снизу и ускорение`;
