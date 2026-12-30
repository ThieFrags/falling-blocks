/** четыре сложности: скорость и разгон во всех режимах, боссы, забег рогалика */
import type { DifficultyKey, Rules } from '../../types';

// Сложность для всех режимов в одном месте: «Вопросы», битвы и рогалик; в классике и «Ритмике» всегда normal.
// Чтобы подкрутить режим, достаточно поменять числа здесь. «Подъём» настраивается в modes/climb-steps.
//   startLevel    прибавка к стартовому уровню скорости
//   rowsPerLevel  через сколько рядов фигуры ускоряются
//   accel         во сколько раз короче пауза на каждом уровне (меньше = резче разгон)
//   boss          hp: здоровье (в забеге важнее run.bossHp), pace: пауза между переходами босса,
//                 speed: скорость предметов, notches: сколько засечек на здоровье,
//                 на каждой по приёму, throwMs: раз в сколько мс кидает предмет,
//                 junkMs: раз в сколько мс снизу лезет ряд у самого слабого босса и у самого сильного
//   run           lives: сердца, garbage: лишние мусорные ряды, rising: раз в сколько мс
//                 мусор поднимается сам в комнатах (0 = никогда), score: множитель очков,
//                 floors: как растут боссы и цели комнат, см. modes/rogue-floors,
//                 bossHp: здоровье боссов забега, если не такое, как в битвах
const difficulties = {
  easy: {
    name: 'Лёгкий',
    icon: 'feather',
    startLevel: 0,
    rowsPerLevel: 14,
    accel: 0.87,
    boss: { hp: 0.8, pace: 1.15, speed: 0.9, notches: 4, throwMs: 36000, junkMs: [28000, 22000] },
    run: { lives: 3, garbage: 0, rising: 0, score: 0.7, floors: 'steep' },
  },
  normal: {
    name: 'Обычный',
    icon: 'shield',
    startLevel: 0,
    rowsPerLevel: 10,
    accel: 0.85,
    boss: { hp: 1, pace: 1, speed: 1, notches: 5, throwMs: 30000, junkMs: [20000, 15000] },
    run: { lives: 2, garbage: 0, rising: 0, score: 1, floors: 'steep' },
  },
  hard: {
    name: 'Сложный',
    icon: 'flame',
    startLevel: 2,
    rowsPerLevel: 8,
    accel: 0.83,
    boss: { hp: 1.755, pace: 0.75, speed: 1.2, notches: 6, throwMs: 25000, junkMs: [15000, 11000] },
    run: { lives: 2, garbage: 1, rising: 14000, score: 1.5, floors: 'steep', bossHp: 1.5 },
  },
  nightmare: {
    name: 'Кошмар',
    icon: 'skull',
    startLevel: 4,
    rowsPerLevel: 5,
    accel: 0.81,
    boss: { hp: 2.34, pace: 0.55, speed: 1.4, notches: 8, throwMs: 20000, junkMs: [11000, 8000] },
    run: { lives: 1, garbage: 2, rising: 9000, score: 2, floors: 'gentle', bossHp: 1.8 },
  },
} satisfies Record<string, Rules>;
export const DIFFICULTIES: Record<keyof typeof difficulties, Rules> = difficulties;
export const DIFFICULTY_KEYS = Object.keys(DIFFICULTIES) as DifficultyKey[];
