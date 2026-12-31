/** ступени «Подъёма»: общие правила и сила каждого усложнения */
import type { Rules } from '../../types';

// Основа для всех ступеней, поля как у DIFFICULTIES в shared/difficulty-levels.
//   prankPace   множитель паузы между пакостями
//   shop        множитель цен в лавке
//   hardJunk    в комнатах часть мусорных рядов с кристаллом
//   steal, cursed, rage  босс знает чужой приём, проклятие на каждом этаже, ярость боссов сразу
export const CLIMB_RULES: Required<Rules> = {
  name: 'Подъём',
  icon: 'flag',
  startLevel: 1,
  rowsPerLevel: 8,
  accel: 0.83,
  boss: { hp: 1.2, pace: 0.8, speed: 1.15, notches: 6, throwMs: 25000, junkMs: [17000, 13000] },
  run: { lives: 1, garbage: 1, rising: 0, score: 1.5, floors: 'gentle' },
  prankPace: 1,
  shop: 1,
  hardJunk: false,
  steal: false,
  cursed: false,
  rage: false,
};

// усложнения ступеней по порядку, со второй; что именно они меняют, написано в content/climb.
// Слова «вдвое», «каждый третий» и «в полтора раза» в описаниях ступеней поправить там же,
// если поменялись prankPace, hardJunkEvery и shopPrices
export const CLIMB_STEP_POWER = {
  risingMs: 20000, // раз в столько поднимается мусорный ряд в комнатах
  prankPace: 0.5, // множитель паузы между пакостями
  bossHealth: 1.2, // множитель здоровья боссов
  hardJunkEvery: 3, // каждый какой мусорный ряд с кристаллом
  startLevels: 1, // прибавка к стартовому уровню скорости
  shopPrices: 1.5, // множитель цен в лавке
};
