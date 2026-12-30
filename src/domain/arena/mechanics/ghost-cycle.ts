/** призрак прошлого: круг из записи нескольких ходов и их повтора по порядку */
import { type MoveRecord, type MoveTape, createTape, isTapeFull, wipeTape, writeMove } from './move-record';

export interface GhostCycle {
  tape: MoveTape;
  turn: number | null; // какой из записанных ходов повторяется, с нуля; null: идёт запись
}

export const createCycle = (size: number): GhostCycle => ({ tape: createTape(size), turn: null });

export function resetCycle(cycle: GhostCycle) {
  wipeTape(cycle.tape);
  cycle.turn = null;
}

// Записать ход, если сейчас запись; возвращает его место или null. Во время повтора ничего не пишется:
// призрак не повторяет ни себя, ни то, чем игрок ему отвечал
export const recordTurn = (cycle: GhostCycle, record: MoveRecord) =>
  cycle.turn === null && !isTapeFull(cycle.tape) ? writeMove(cycle.tape, record) : null;

// запись заполнена: пора повторять. true, если повтор начался именно сейчас
export function startRepeat(cycle: GhostCycle) {
  if (cycle.turn !== null || !isTapeFull(cycle.tape)) return false;
  cycle.turn = 0;
  return true;
}

export const repeatedMove = (cycle: GhostCycle): MoveRecord | null =>
  cycle.turn === null ? null : cycle.tape.records[cycle.turn];

// ход повторён; true: круг закончен, запись стёрта и начинается заново
export function finishRepeat(cycle: GhostCycle) {
  if (cycle.turn === null) return false;
  cycle.turn++;
  if (cycle.turn < cycle.tape.records.length) return false;
  resetCycle(cycle);
  return true;
}
