/** сложность всех режимов: скорость, ускорение, боссы, забег */
import type { DifficultyKey, Rules } from '../types';

// Сложность для всех режимов в одном месте: битвы, рогалик и обычные паки (там всегда normal).
// Чтобы подкрутить режим, достаточно поменять числа здесь.
//   startLevel    прибавка к стартовому уровню скорости
//   rowsPerLevel  через сколько рядов фигуры ускоряются
//   accel         во сколько раз короче пауза на каждом уровне (меньше = резче разгон)
//   boss          hp: здоровье, pace: пауза между бросками, speed: скорость предметов,
//                 twin: с какой доли здоровья кидает по два
//   run           lives: сердца, garbage: лишние мусорные ряды, rising: раз в сколько мс
//                 мусор поднимается сам (0 = никогда), score: множитель очков
const difficulties = {
  easy: {
    name: 'Лёгкий',
    icon: 'feather',
    startLevel: 0,
    rowsPerLevel: 14,
    accel: 0.87,
    boss: { hp: 0.8, pace: 1.15, speed: 0.9, twin: 0 },
    run: { lives: 3, garbage: 0, rising: 0, score: 0.7 },
  },
  normal: {
    name: 'Обычный',
    icon: 'shield',
    startLevel: 0,
    rowsPerLevel: 10,
    accel: 0.85,
    boss: { hp: 1, pace: 1, speed: 1, twin: 0.25 },
    run: { lives: 2, garbage: 0, rising: 0, score: 1 },
  },
  hard: {
    name: 'Сложный',
    icon: 'flame',
    startLevel: 2,
    rowsPerLevel: 8,
    accel: 0.83,
    boss: { hp: 1.35, pace: 0.75, speed: 1.2, twin: 0.5 },
    run: { lives: 2, garbage: 1, rising: 17000, score: 1.5 },
  },
  nightmare: {
    name: 'Кошмар',
    icon: 'skull',
    startLevel: 4,
    rowsPerLevel: 5,
    accel: 0.81,
    boss: { hp: 1.8, pace: 0.55, speed: 1.4, twin: 1 },
    run: { lives: 1, garbage: 2, rising: 9000, score: 2 },
  },
} satisfies Record<string, Rules>;
export const DIFFICULTIES: Record<keyof typeof difficulties, Rules> = difficulties;
export const DIFFICULTY_KEYS = Object.keys(DIFFICULTIES) as DifficultyKey[];

// «Подъём»: основа для всех ступеней, усложнения добавляет content/climb.
//   prankPace   множитель паузы между пакостями
//   shop        множитель цен в лавке
//   quizGarbage лишние ряды за ошибки в викторине
//   steal, cursed, rage  босс кидает чужое, проклятие на каждом этаже, ярость боссов сразу
export const CLIMB_RULES: Required<Rules> = {
  name: 'Подъём',
  icon: 'flag',
  startLevel: 1,
  rowsPerLevel: 8,
  accel: 0.83,
  boss: { hp: 1.2, pace: 0.8, speed: 1.15, twin: 0.4 },
  run: { lives: 1, garbage: 1, rising: 0, score: 1.5 },
  prankPace: 1,
  shop: 1,
  quizGarbage: 0,
  steal: false,
  cursed: false,
  rage: false,
};
