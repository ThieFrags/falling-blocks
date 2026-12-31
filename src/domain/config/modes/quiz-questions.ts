/** замки на фигурах, время на ответ, серия и штраф: только режим «Вопросы» */
import { FALL_PAUSE } from '../shared/piece-speed';

// chanceStep: шанс замка растёт на столько с каждой фигурой без вопроса и сбрасывается после него
// freePieces: столько первых фигур партии всегда без замка
export const QUIZ_LOCK = { chanceStep: 0.085, freePieces: 3 };

// Сколько времени даёт вопрос. usual: обычный, missing: «Чего не хватает?», full: рецепт целиком.
// waitMs: сколько приземлившаяся фигура ждёт ответа; fallPauseMs: пауза падения, пока решают, не короче этой
export const QUESTION_PACE = {
  usual: { waitMs: 5000, fallPauseMs: FALL_PAUSE.firstLevelMs },
  missing: { waitMs: 8000, fallPauseMs: 1500 },
  full: { waitMs: 20000, fallPauseMs: 2500 },
};

// серия верных ответов подряд: замедление, потом лазер, и серия начинается заново
export const QUIZ_STREAK = {
  slowdownAt: 3,
  slowdownMs: 20000,
  slowdownFallPause: 2.5, // множитель паузы падения
  laserAt: 5,
};

// Пропуск: фигура легла с замком, а ответа не было.
// rows: сколько мусорных рядов снизу за первый, второй и третий пропуск подряд, дальше как за третий.
// haste: во сколько раз быстрее падают фигуры и сколько это длится
export const SKIP_PENALTY = { rows: [1, 2, 3], haste: 1.3, hasteMs: 15000 };

// Вопрос по рецепту. missingChance: шанс вопроса «чего не хватает», иначе рецепт собирают целиком.
// wrongOptions: неверных вариантов в первом; items и minExtraItems: сколько предметов
// лежит под сеткой во втором и сколько из них точно лишние
export const CRAFT_QUESTION = { missingChance: 0.6, wrongOptions: 3, items: 5, minExtraItems: 2 };
