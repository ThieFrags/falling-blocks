/** призрак прошлого: круг из записи нескольких ходов и их повтора по порядку */
import { type MoveRecord, type MoveTape, createTape, isTapeFull, wipeTape, writeMove } from './move-record';

export interface GhostCycle {
  tape: MoveTape;
  turn: number | null; // какой из записанных ходов повторяется, с нуля; null: идёт запись
  rest: number; // столько ходов передышки осталось до новой записи
}

export const createCycle = (size: number): GhostCycle => ({ tape: createTape(size), turn: null, rest: 0 });

// стереть запись; restMoves ходов после этого не пишутся
export function resetCycle(cycle: GhostCycle, restMoves = 0) {
  wipeTape(cycle.tape);
  cycle.turn = null;
  cycle.rest = restMoves;
}

// Записать ход, если сейчас запись; возвращает его место или null. Во время повтора ничего не пишется:
// призрак не повторяет ни себя, ни то, чем игрок ему отвечал
export function recordTurn(cycle: GhostCycle, record: MoveRecord) {
  if (cycle.turn !== null || isTapeFull(cycle.tape)) return null;
  if (cycle.rest > 0) {
    cycle.rest--;
    return null;
  }
  return writeMove(cycle.tape, record);
}

// запись заполнена: пора повторять. true, если повтор начался именно сейчас
export function startRepeat(cycle: GhostCycle) {
  if (cycle.turn !== null || !isTapeFull(cycle.tape)) return false;
  cycle.turn = 0;
  return true;
}

export const repeatedMove = (cycle: GhostCycle): MoveRecord | null =>
  cycle.turn === null ? null : cycle.tape.records[cycle.turn];

// ход повторён; true: круг закончен, запись стёрта и после передышки начнётся заново
export function finishRepeat(cycle: GhostCycle, restMoves = 0) {
  if (cycle.turn === null) return false;
  cycle.turn++;
  if (cycle.turn < cycle.tape.records.length) return false;
  resetCycle(cycle, restMoves);
  return true;
}
