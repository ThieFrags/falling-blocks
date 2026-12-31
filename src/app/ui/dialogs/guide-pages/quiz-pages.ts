/** правила режима «Вопросы» */
import { decimal, seconds } from '../../../../domain/common/utils';
import { QUESTION_PACE, QUIZ_STREAK, SKIP_PENALTY } from '../../../../domain/config/modes/quiz-questions';
import { COLORS } from '../../../../domain/config/shared/piece-shapes';
import { art } from './page';
import type { GuidePage } from './page';

export const QUIZ_PAGES: GuidePage[] = [
  {
    title: 'Замок на фигуре',
    draw(c) {
      const { many, say } = art(c);
      many(
        [
          [2, 2],
          [3, 2],
          [4, 2],
          [3, 1],
        ],
        COLORS[2],
      );
      say('🔒', 70, 14, 20);
      say('→', 140, 50, 26);
      say('?', 210, 50, 54, '#ffd166');
    },
    text: () => [
      'Иногда на фигуре замок 🔒. Чтобы повернуть её, уронить или отложить, сначала ответь на вопрос.',
      'Отвечай клавишами 1–4 или мышью. Фигура в это время медленно падает.',
      'Верный ответ выполняет действие. Ошибка сразу роняет фигуру как есть.',
      '«Отмена» прячет вопрос. Откроешь снова: он тот же, и время идёт дальше.',
      `Тема «Крафт»: иногда рецепт собирают целиком. Выбери предмет, нажми на клетки, потом Enter. На дне фигура ждёт ${seconds(QUESTION_PACE.full.waitMs)}.`,
    ],
  },
  {
    title: 'Серия и пропуск',
    draw(c) {
      const { block, say } = art(c);
      for (let i = 0; i < 5; i++) {
        block(i * 2 + 2, 2, i === 2 ? COLORS[1] : i === 4 ? COLORS[4] : COLORS[3]);
        say(String(i + 1), i * 40 + 50, 50, 13, '#0c1020');
      }
      say('⏳', 130, 20, 24);
      say('⚡', 210, 20, 24);
    },
    text: () => [
      `${QUIZ_STREAK.slowdownAt} верных ответа подряд: падение замедляется на ${seconds(QUIZ_STREAK.slowdownMs)}.`,
      `${QUIZ_STREAK.laserAt} подряд: лазер сжигает нижний ряд, и серия начинается заново.`,
      'Ошибка, «Отмена» и пропуск обнуляют серию.',
      `Фигура легла без ответа: это пропуск. Снизу поднимется мусор, за пропуски подряд ${SKIP_PENALTY.rows.join(', ')} ряда, и ${seconds(SKIP_PENALTY.hasteMs)} всё падает в ${decimal(SKIP_PENALTY.haste)} раза быстрее.`,
      'Любой ответ, даже неверный, пропуском не считается.',
    ],
  },
];
