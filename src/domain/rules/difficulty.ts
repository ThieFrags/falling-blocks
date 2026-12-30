/** текущая сложность и скорость падения */
import type { DifficultyKey, Rules } from '../types';
import { decimal, plural, secondsShort } from '../common/utils';
import { DIFFICULTIES } from '../config/shared/difficulty-levels';
import { FALL_PAUSE } from '../config/shared/piece-speed';
import { FIRST_RISING_MS } from '../config/modes/rogue-floors';
import { game, run, settings } from '../state/state';

// Текущая сложность и всё, что из неё следует: скорость падения и подписи.
export const difficulty = () => (run.active && run.rules) || DIFFICULTIES[chosenLevel()];

function chosenLevel(): DifficultyKey {
  if (run.active) return run.level;
  if (game.mode === 'boss') return settings.bossLevel;
  if (game.mode === 'quiz') return settings.quizLevel;
  return 'normal';
}

// с какого уровня скорости начинается бой, этаж или партия; ряды считаются с этого момента
export function setSpeedBase(level: number) {
  game.baseLevel = level + difficulty().startLevel;
  game.levelFrom = game.lines;
  updateLevel();
}

export function updateLevel() {
  game.level =
    game.baseLevel + Math.floor(Math.max(0, game.lines - game.levelFrom) / difficulty().rowsPerLevel);
}

// пауза между шагами фигуры в мс на уровне level
export const fallInterval = (level = game.level, accel = difficulty().accel) =>
  Math.max(FALL_PAUSE.fastestMs, FALL_PAUSE.firstLevelMs * accel ** (level - 1));

// подпись о скорости, одинаковая для битв и рогалика
export function describeSpeed(d: Rules) {
  const start = FALL_PAUSE.firstLevelMs / fallInterval(1 + d.startLevel, d.accel);
  return `Старт ×${start.toFixed(1).replace('.', ',')}, ускорение каждые ${plural(d.rowsPerLevel, 'ряд', 'ряда', 'рядов')}`;
}

export function describeRun({ run: r }: Rules) {
  return [
    plural(r.lives, 'сердце', 'сердца', 'сердец'),
    r.rising
      ? `мусор снизу в комнатах каждые ${secondsShort(r.rising)} с (первый через ${secondsShort(FIRST_RISING_MS)})`
      : 'без лишнего мусора',
    `очки ×${decimal(r.score)}`,
  ].join(', ');
}
