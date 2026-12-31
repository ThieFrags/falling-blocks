/** рычаг риска UPGRADER: названия и награды */
import type { Risk, RiskKey } from '../types';

// Насколько ниже шанс и сколько крутится стрелка: config/modes/rogue-upgrader.
// bonus: что выпадет вместе с целью. При неудаче ставка сгорает в любом режиме
const risks = {
  calm: { name: 'Спокойно', text: 'Только цель', bonus: null },
  bold: { name: 'Рискнуть', text: 'Цель и уровень случайной причмочки', bonus: 'card' },
  allIn: { name: 'Ва-банк', text: 'Цель и случайная редкая с полки', bonus: 'relic' },
} satisfies Record<RiskKey, Risk>;
export const RISKS: Record<RiskKey, Risk> = risks;
