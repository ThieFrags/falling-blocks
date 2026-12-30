/** расписание поворотов: через сколько фигур сменится направление и куда полетят фигуры из «Дальше» */
import type { Direction } from '../direction';
import type { PieceQueue } from '../piece-queue';

export interface TurnSchedule {
  dir: Direction; // куда летят фигуры сейчас
  every: number; // фигур между сменами
  left: number; // фигур до смены вместе с той, что в полёте
  turn: (dir: Direction) => Direction; // следующее направление: напротив, по кругу…
}

export const createSchedule = (dir: Direction, every: number, turn: TurnSchedule['turn']): TurnSchedule => ({
  dir,
  every,
  left: every,
  turn,
});

// чаще или реже; уже начатый отсчёт только сокращается
export const setPace = (schedule: TurnSchedule, every: number) =>
  void Object.assign(schedule, { every, left: Math.min(schedule.left, every) });

// фигура легла; true: пора менять направление
export const countPiece = (schedule: TurnSchedule) => --schedule.left <= 0;

export function turnNow(schedule: TurnSchedule) {
  schedule.dir = schedule.turn(schedule.dir);
  schedule.left = schedule.every;
}

// куда полетит фигура, до которой уложат ещё before других
export function directionAfter({ dir, every, left, turn }: TurnSchedule, before: number) {
  for (let n = before - left; n >= 0; n -= every) dir = turn(dir);
  return dir;
}

// Стрелки у «Дальше» и Hold. isFlying: на поле уже есть фигура, очередь пойдёт после неё
export function aimQueue(queue: PieceQueue, schedule: TurnSchedule, isFlying: boolean) {
  const first = isFlying ? 1 : 0;
  queue.next.forEach((piece, i) => (piece.dir = directionAfter(schedule, first + i)));
  // обмен за этот ход уже был: из Hold фигура выйдет не раньше следующего
  if (queue.held) queue.held.dir = directionAfter(schedule, queue.canHold ? 0 : first);
}
