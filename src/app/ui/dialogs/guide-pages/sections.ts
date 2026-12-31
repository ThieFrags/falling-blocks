/** разделы обучения: какие страницы видит игрок в каждом режиме */
import type { GuideSection } from '../../state';
import { BASICS } from './basics';
import { BOSS_PAGES } from './boss-pages';
import type { GuidePage } from './page';
import { QUIZ_PAGES } from './quiz-pages';
import { RHYTHM_PAGES } from './rhythm-pages';
import { CLIMB_PAGE, RUN_PAGES } from './run-pages';
import { CRAFT_TOOLS, FIELD_BONUSES } from './shared-pages';

// Общие страницы в конце: в других режимах игрок мог их уже видеть.
export const GUIDE: Record<GuideSection, { name: string; pages: GuidePage[] }> = {
  basics: { name: 'Основы', pages: [BASICS] },
  quiz: { name: 'Вопросы', pages: [...QUIZ_PAGES, FIELD_BONUSES, CRAFT_TOOLS] },
  rhythm: { name: 'Ритмика', pages: [...RHYTHM_PAGES, FIELD_BONUSES, CRAFT_TOOLS] },
  boss: { name: 'Битва', pages: [...BOSS_PAGES, FIELD_BONUSES] },
  rogue: { name: 'Рогалик', pages: [...RUN_PAGES, FIELD_BONUSES] },
  climb: { name: 'Подъём', pages: [CLIMB_PAGE, ...RUN_PAGES, FIELD_BONUSES] },
};
