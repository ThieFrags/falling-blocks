/** текущая сложность и скорость падения */
import type { Rules } from '../types';
import { plural } from '../common/utils';
import { DIFFICULTIES } from '../config/difficulty';
import { PACKS } from '../content/packs';
import { game, run, settings } from '../state/state';

// Текущая сложность и всё, что из неё следует: скорость падения и подписи.
export const difficulty = () =>
  (run.active && run.rules) ||
  DIFFICULTIES[run.active ? run.level : PACKS[game.pack].boss ? settings.bossLevel : 'normal'];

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
export const FALL_START = 800,
  FALL_MIN = 80;

export const fallInterval = (level = game.level, accel = difficulty().accel) =>
  Math.max(FALL_MIN, FALL_START * accel ** (level - 1));

// подпись о скорости, одинаковая для битв и рогалика
export function describeSpeed(d: Rules) {
  const start = FALL_START / fallInterval(1 + d.startLevel, d.accel);
  return `Старт ×${start.toFixed(1).replace('.', ',')}, ускорение каждые ${plural(d.rowsPerLevel, 'ряд', 'ряда', 'рядов')}`;
}

export function describeRun({ run: r }: Rules) {
  return [
    plural(r.lives, 'сердце', 'сердца', 'сердец'),
    r.rising ? `мусор снизу каждые ${r.rising / 1000} с` : 'без лишнего мусора',
    `очки ×${String(r.score).replace('.', ',')}`,
  ].join(', ');
}
