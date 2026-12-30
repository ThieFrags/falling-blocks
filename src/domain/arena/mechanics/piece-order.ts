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
  skip?: number; // столько ближайших фигур не просить: выполнить такой заказ можно не думая
  heldChance: number; // как часто первой пробует фигуру из Hold
}

// куда нести: сторона и её клетки, хватит любой
export interface OrderTarget {
  side: Direction;
  cells: Point[];
}

// Виды фигур, которые игрок точно получит за срок. Пропущенные не просим, даже если такая же лежит в Hold
export function comingPieces(queue: PieceQueue, moves: number, skip = 0) {
  const soon = queue.next.slice(0, skip).map(piece => piece.t),
    later = [...queue.next.slice(skip, moves), ...(queue.held ? [queue.held] : [])].map(piece => piece.t);
  return [...new Set(later)].filter(t => !soon.includes(t));
}

function reachableTargets(field: ArenaField, t: number, targets: OrderTarget[]) {
  const places = restingPlaces(field, launch(field, t, COLORS[t], 0, 'down'));
  return targets.filter(target => canReach(places, target.cells));
}

// null: ни одну из ближайших фигур ни к одной цели не довести
export function pickOrder(
  field: ArenaField,
  queue: PieceQueue,
  targets: OrderTarget[],
  { moves, skip, heldChance }: OrderRules,
): (PieceOrder & { side: Direction }) | null {
  const coming = shuffle(comingPieces(queue, moves, skip)),
    held = dice() < heldChance ? coming.filter(t => t === queue.held?.t) : [],
    wishes = new Set([...held, ...coming]);
  for (const t of wishes) {
    const open = reachableTargets(field, t, targets);
    if (open.length) return { t, left: moves, side: open[randomInt(0, open.length - 1)].side };
  }
  return null;
}
