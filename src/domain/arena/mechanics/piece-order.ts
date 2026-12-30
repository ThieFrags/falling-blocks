/** заказ фигуры: только та, что успеет прийти из «Дальше» или лежит в Hold, и только если до цели есть путь */
import type { Point } from '../../types';
import { COLORS } from '../../config/shared/piece-shapes';
import { dice, randomInt, shuffle } from '../../common/random';
import type { Direction } from '../direction';
import type { ArenaField } from '../field';
import { launch } from '../flight';
import type { PieceQueue } from '../piece-queue';
import { canReach, restingPlaces } from './piece-reach';

export interface PieceOrder {
  t: number; // номер в SHAPES
  left: number; // сколько укладок осталось
}

export interface OrderRules {
  moves: number; // срок в укладках: дальше в очередь не заглядываем
  heldChance: number; // как часто первой пробует фигуру из Hold
}

// куда нести: сторона и её клетки, хватит любой
export interface OrderTarget {
  side: Direction;
  cells: Point[];
}

// виды фигур, которые игрок точно получит за срок
export const comingPieces = (queue: PieceQueue, moves: number) => [
  ...new Set([...queue.next.slice(0, moves), ...(queue.held ? [queue.held] : [])].map(piece => piece.t)),
];

function reachableTargets(field: ArenaField, t: number, targets: OrderTarget[]) {
  const places = restingPlaces(field, launch(field, t, COLORS[t], 0, 'down'));
  return targets.filter(target => canReach(places, target.cells));
}

// null: ни одну из ближайших фигур ни к одной цели не довести
export function pickOrder(
  field: ArenaField,
  queue: PieceQueue,
  targets: OrderTarget[],
  { moves, heldChance }: OrderRules,
): (PieceOrder & { side: Direction }) | null {
  const held = queue.held && dice() < heldChance ? [queue.held.t] : [],
    wishes = new Set([...held, ...shuffle(comingPieces(queue, moves))]);
  for (const t of wishes) {
    const open = reachableTargets(field, t, targets);
    if (open.length) return { t, left: moves, side: open[randomInt(0, open.length - 1)].side };
  }
  return null;
}
