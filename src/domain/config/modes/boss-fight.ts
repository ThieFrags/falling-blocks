/** ход боя: броски, движение, ярость, отбивание, урон. Битва с боссом, рогалик, «Подъём» */
// Здоровье у каждого босса своё: content/bosses. Что делают предметы: modes/boss-items, приёмы на засечках: modes/boss-tricks.
// Множители сложности: shared/difficulty-levels.

// урон боссу; рогалик усиливает его причмочками, см. modes/rogue-upgrades
export const BOSS_DAMAGE = {
  rows: [0, 10, 24, 42, 70], // за 0, 1, 2, 3, 4 ряда сразу
  clusterPerCell: 1.2,
  rainbowPerCell: 1.5,
  dynamitePerCell: 2.5,
  furyPerCell: 1.5,
  cartPerRow: 8,
  tSpin: 18,
  comboPerMove: 2, // умножается на длину комбо
  answer: 14, // верный ответ
  deflect: 8, // отбитый предмет: меньше, чем за ряд, чтобы не выгодно было только отбивать
  laser: 30,
  bomb: 28, // собрал ряд с бомбой
};
// лечение босса: ошибка в вопросе и бомба, которую не успели убрать
export const BOSS_HEAL = { mistake: 10, bomb: 22 };

// вопрос пропущен: босс лечится на долю полного здоровья и столько времени в ярости
export const BOSS_SKIP_PENALTY = { healShare: 0.1, rageMs: 20000 };

// босс, выбранный отдельно, сильнее, чем в БОСС РАШ: множители здоровья и скорости предметов
export const HARD_BOSS = { hp: 1.4, speed: 1.15 };

// БОСС РАШ: по заряду каждого сувенира за каждых двух боссов. См. экран битвы и обучение.
export const RUSH_CHARGE_EVERY_BOSSES = 2;

// С какого уровня скорости начинается бой. БОСС РАШ: с каждым боссом на уровень быстрее.
// Отдельный босс: на уровень быстрее через каждые hardBossesPerLevel боссов. В рогалике решает этаж.
export const BOSS_START_LEVEL = { rush: 1, hard: 3, hardBossesPerLevel: 2 };

// Мусор снизу, чтобы бой нельзя было тянуть. Как часто: boss.junkMs в shared/difficulty-levels.
// Фигура в игре дольше stallMs: таймер идёт в faster раз быстрее, пока не выйдет следующая
export const BOSS_JUNK = { stallMs: 6000, faster: 2 };

// ярость босса: ниже этой доли здоровья; во сколько раз быстрее ходит и лезет мусор.
// С затягиванием не складывается: действует что сильнее
export const BOSS_RAGE = { healthShare: 0.5, moveSpeed: 1.4, junkSpeed: 1.5 };

// как босс ходит над полем между тремя точками
export const BOSS_MOVE = { perLaneMs: 900, firstPauseMs: 3000, minPauseMs: 2600, maxPauseMs: 4600 };

// Бросок: замах, полёт от руки до верха столбца и обратный полёт отбитого предмета.
// Как часто кидает: boss.throwMs в shared/difficulty-levels, pauseSpread: случайный разброс, множители от и до
export const BOSS_THROW = {
  firstPauseMs: 12000,
  windupMs: 800,
  tossMs: 650,
  returnMs: 380,
  pauseSpread: [0.85, 1.15],
  startRow: -2,
  minColumnsFromLast: 3, // не ближе к прошлому броску
  minColumnsFromFlying: 3, // и к предмету, который ещё летит
} as const;

// предмет пролетает всё поле, 20 клеток, за 4 секунды
export const ITEM_FALL_CELLS_PER_MS = 20 / 4000;

// Отбивание: выше ряда firstRow предмет пролетает сквозь фигуру; насколько близко к нему нужна клетка фигуры;
// sideCells: насколько предмет должен быть сбоку от середины фигуры, чтобы улететь в эту сторону
export const PARRY = { firstRow: 3, touchColumns: 1, touchRows: 0.9, sideCells: 0.6 };
