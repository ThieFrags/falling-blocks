/** имена легендарных боссов: сами боссы грузятся после меню, а забег называет их раньше */
import type { LegendKey } from '../types';

export const LEGEND_NAMES: Record<LegendKey, string> = {
  magnitude: 'Магнитуда',
  twins: 'Близнецы',
  eater: 'Пожиратель фигур',
  keeper: 'Хранитель времени',
  architect: 'Архитектор',
  singularity: 'Сингулярность',
};
