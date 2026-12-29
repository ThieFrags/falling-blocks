/** замки на фигурах и серия: «Вопросы», «Ритмика» и битвы. Вопросы по рецептам: ещё и викторина рогалика */
// chanceStep: шанс замка растёт на столько с каждой фигурой без вопроса и сбрасывается после него
// freePieces: столько первых фигур партии всегда без замка
export const QUIZ_LOCK = { chanceStep: 0.085, freePieces: 3 };

// сколько приземлившаяся фигура ждёт ответа; fullCraft: рецепт, который собирают целиком
export const ANSWER_TIME = { usualMs: 5000, fullCraftMs: 12000 };

// Пока решают рецепт целиком, пауза падения не короче этой.
// На обычном вопросе не короче первого уровня: FALL_PAUSE.firstLevelMs в shared/piece-speed.
export const FULL_CRAFT_FALL_PAUSE_MS = 1500;

// серия верных ответов подряд: замедление, потом лазер, и серия начинается заново
export const QUIZ_STREAK = {
  slowdownAt: 3,
  slowdownMs: 20000,
  slowdownFallPause: 2.5, // множитель паузы падения; в ритме фигура шагает вдвое реже
  laserAt: 5,
};

// Вопрос по рецепту. missingChance: шанс вопроса «чего не хватает», иначе рецепт собирают целиком.
// wrongOptions: неверных вариантов в первом; items и minExtraItems: сколько предметов
// лежит под сеткой во втором и сколько из них точно лишние
export const CRAFT_QUESTION = { missingChance: 0.6, wrongOptions: 3, items: 5, minExtraItems: 2 };
