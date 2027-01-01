/** заряд поворота: копится по меткам и выпускает фигуру с соседнего края */
import { type Direction, turnDirection } from '../direction';
import type { ArenaField } from '../field';
import { type Flyer, carry, fits, launch } from '../flight';
import type { QueuedPiece } from '../piece-queue';

export interface Charge {
  marks: number; // накоплено до следующего заряда
  charge: number;
}

// Запас полон: метки не копятся. true: появился новый заряд
export function addMarks(state: Charge, count: number, { marks, max }: { marks: number; max: number }) {
  const before = state.charge,
    total = state.marks + count;
  state.charge = Math.min(max, before + Math.floor(total / marks));
  state.marks = state.charge < max ? total % marks : 0;
  return state.charge > before;
}

const enter = (field: ArenaField, { t, look, id }: QueuedPiece | Flyer, dir: Direction) =>
  launch(field, t, look, id, dir);

// Та же фигура с соседнего края: quarter 1 край по часовой, −1 против. null: там занято
export function turnEntry(field: ArenaField, flyer: Flyer, quarter: 1 | -1) {
  const turned = carry(enter(field, flyer, turnDirection(flyer.dir, quarter)), flyer);
  return fits(field, turned) ? turned : null;
}

export const canEnter = (field: ArenaField, piece: QueuedPiece | Flyer, dir = piece.dir) =>
  fits(field, enter(field, piece, dir));

export const freeTurns = (field: ArenaField, piece: QueuedPiece) =>
  [1, -1].map(quarter => turnDirection(piece.dir, quarter)).filter(dir => canEnter(field, piece, dir));
