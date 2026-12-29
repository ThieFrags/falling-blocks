/** чего стоит пропущенный вопрос */
import { percent, plural } from '../common/utils';
import { BOSS_SKIP_PENALTY } from '../config/modes/boss-fight';
import { SKIP_PENALTY } from '../config/modes/quiz-questions';
import { boss, quiz } from '../state/state';
import { isBossFight, isWounded } from './boss';

// сколько рядов поднимет следующий пропуск: чем больше подряд, тем больше
export const skipRows = () => SKIP_PENALTY.rows[Math.min(quiz.skipsInRow, SKIP_PENALTY.rows.length - 1)];

// лечение не выше полного здоровья; ярость новая, если после лечения босс не злится сам
export function bossSkipPenalty() {
  const hp = Math.min(boss.maxHp, boss.hp + Math.round(boss.maxHp * BOSS_SKIP_PENALTY.healShare));
  return { heal: hp - boss.hp, isRageNew: !isWounded(hp) };
}

// надпись на знаке: с каждым пропуском подряд злее
const SKIP_TITLES = ['Аболтус! Вопрос пропущен', 'Опять? Аболтус!', 'Аболтус пропускает все вопросы'];
export const skipTitle = () => SKIP_TITLES[Math.min(quiz.skipsInRow, SKIP_TITLES.length - 1)];

// предупреждение под замком
export function skipWarning() {
  if (!isBossFight()) return `Пропустишь: ${plural(skipRows(), 'ряд', 'ряда', 'рядов')} снизу и ускорение`;
  const { heal, isRageNew } = bossSkipPenalty();
  const effects = [
    ...(heal ? [`босс +${percent(BOSS_SKIP_PENALTY.healShare)}%`] : []),
    ...(isRageNew ? ['ярость'] : []),
  ];
  return 'Пропустишь: ' + effects.join(' и ');
}
