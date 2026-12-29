/** этажи: здоровье боссов, скорость, вопросы, сердца. Рогалик и «Подъём» */
import type { NatureGrades, TopicKey } from '../../types';

export const RUN_FLOORS = 6;

// дальше по одному числу на этаж
export const RUN_BOSS_HP = [150, 190, 235, 285, 340, 420],
  // уровень скорости; к нему прибавляется startLevel сложности
  RUN_SPEED = [1, 2, 4, 5, 7, 8],
  // тема викторины, сложнее с каждым этажом; у «Природы» ещё и классы
  RUN_QUIZ: { topic: TopicKey; grades?: NatureGrades }[] = [
    { topic: 'nature', grades: 'grades5to6' },
    { topic: 'nature', grades: 'grades5to6' },
    { topic: 'nature', grades: 'grade7' },
    { topic: 'nature', grades: 'grades8to9' },
    { topic: 'craft' },
    { topic: 'hard' },
  ];

// Мусор сам поднимается только там, где у сложности или ступени задано rising. Первый раз через столько:
export const FIRST_RISING_MS = 15000;

// Потерял сердце: сгорает верх поля, не меньше minRows рядов сверху и не меньше share занятой высоты.
export const HEART_LOSS_BURN = { minRows: 12, share: 0.5 };
