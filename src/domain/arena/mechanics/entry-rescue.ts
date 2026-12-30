/** вход занят, но бой ещё не проигран: короткое окно, чтобы выбрать соседний край */
import type { AnyBattle } from '../battle';
import type { Direction } from '../direction';
import { canEnter, freeTurns } from './turn-charge';

export interface Rescue {
  left: number; // мс
  dirs: Direction[]; // откуда можно войти
}
type Rescued = AnyBattle & { rescue: Rescue | null };

// Звать перед выпуском фигуры. Пока окно открыто, фигуры в полёте нет, а клавиши действуют.
// false: вход свободен или спасаться некуда, пусть решает обычный ход боя
export function openRescue(battle: Rescued, ms: number) {
  const [piece] = battle.queue.next;
  if (canEnter(battle.field, piece)) return false;
  const dirs = freeTurns(battle.field, piece);
  if (!dirs.length) return false;
  Object.assign(battle, { rescue: { left: ms, dirs }, stage: 'flight', flyer: null });
  return true;
}

// true: время вышло, фигура выйдет там, где занято
export function tickRescue(battle: Rescued, dt: number) {
  if (!battle.rescue) return false;
  battle.rescue.left -= dt;
  if (battle.rescue.left > 0) return false;
  closeRescue(battle);
  return true;
}

// false: с этого края тоже не войти
export function takeRescue(battle: Rescued, dir: Direction) {
  if (!battle.rescue?.dirs.includes(dir)) return false;
  battle.queue.next[0].dir = dir;
  closeRescue(battle);
  return true;
}

function closeRescue(battle: Rescued) {
  battle.rescue = null;
  battle.stage = 'ready';
}
