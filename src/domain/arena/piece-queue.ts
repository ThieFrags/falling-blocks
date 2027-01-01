/** очередь фигур: «Дальше», Hold и сторона входа */
import { shuffle } from '../common/random';
import { NEXT_PIECES } from '../config/shared/board-size';
import { COLORS, SHAPES } from '../config/shared/piece-shapes';
import type { Direction } from './direction';

export interface QueuedPiece {
  id: number; // номер по порядку, у каждой фигуры свой
  t: number;
  look: string;
  dir: Direction; // куда полетит
  isDirHidden?: boolean; // сторона ещё не объявлена: в «Дальше» вместо стрелки вопрос
  mark?: number; // какая по счёту клетка радужная, с нуля
  isJelly?: boolean; // ляжет и зальёт дырку
}

export interface PieceQueue {
  bag: number[];
  next: QueuedPiece[];
  held: QueuedPiece | null;
  canHold: boolean; // обмен один раз на фигуру
  made: number;
}

export const createQueue = (): PieceQueue => ({ bag: [], next: [], held: null, canHold: true, made: 0 });

function makeQueued(queue: PieceQueue): QueuedPiece {
  if (!queue.bag.length) queue.bag = shuffle([...SHAPES.keys()]);
  const t = queue.bag.pop()!;
  return { id: queue.made++, t, look: COLORS[t], dir: 'down' };
}

// Дополнить «Дальше». dress задаёт новой фигуре сторону входа или вид
export function fillQueue(queue: PieceQueue, dress?: (piece: QueuedPiece) => void) {
  while (queue.next.length < NEXT_PIECES) {
    const piece = makeQueued(queue);
    dress?.(piece);
    queue.next.push(piece);
  }
}

// готовая ситуация: первыми выйдут эти фигуры, номера из PIECE
export function stackQueue(queue: PieceQueue, order: number[], dir: Direction = 'down') {
  const first = order.map((t): QueuedPiece => ({ id: queue.made++, t, look: COLORS[t], dir }));
  queue.next = [...first, ...queue.next].slice(0, Math.max(NEXT_PIECES, order.length));
}
