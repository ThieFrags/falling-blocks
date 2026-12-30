import { describe, expect, it } from 'vitest';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import type { Point } from '../src/domain/types';
import { createField, fillField } from '../src/domain/arena/field';
import { launch, place } from '../src/domain/arena/flight';
import { createQueue, stackQueue } from '../src/domain/arena/piece-queue';
import { takePiece } from '../src/domain/arena/mechanics/feeding';
import { comingPieces, pickOrder } from '../src/domain/arena/mechanics/piece-order';
import { canReach, restingPlaces } from '../src/domain/arena/mechanics/piece-reach';

const LOOKS = { '#': 'junk' };
const start = (field: ReturnType<typeof createField>, t: number) => launch(field, t, 'red', 0, 'down');

describe('куда дойдёт фигура', () => {
  it('под навес заезжает сбоку, а в закрытую яму не попадает', () => {
    const field = createField(10, 8);
    fillField(field, ['...####...', '..........', '..........'], LOOKS);
    expect(canReach(restingPlaces(field, start(field, PIECE.O)), [[4, 7]])).toBe(true);
    fillField(field, ['...####...', '..#....#..', '..#....#..'], LOOKS);
    expect(canReach(restingPlaces(field, start(field, PIECE.O)), [[4, 7]])).toBe(false);
  });

  it('пролететь мимо мало: на цели надо остановиться', () => {
    const field = createField(10, 8);
    expect(canReach(restingPlaces(field, start(field, PIECE.O)), [[0, 3]])).toBe(false);
  });
});

describe('заказ', () => {
  const targets = (cells: Point[]) => [{ side: 'up' as const, cells }];
  const queue = createQueue();
  stackQueue(queue, [PIECE.O, PIECE.O, PIECE.T, PIECE.I, PIECE.S]);

  it('видит только то, что придёт за срок, и Hold', () => {
    expect(comingPieces(queue, 3)).toEqual([PIECE.O, PIECE.T]);
    expect(comingPieces(queue, 3, 2)).toEqual([PIECE.T]);
    expect(comingPieces(queue, 3, 1)).toEqual([PIECE.T]); // такая же O выходит прямо сейчас
    queue.held = { id: 9, t: PIECE.L, look: 'red', dir: 'down' };
    expect(comingPieces(queue, 1)).toEqual([PIECE.O, PIECE.L]);
  });

  it('просит только ту фигуру, что пролезет к цели', () => {
    const field = createField(10, 8);
    // колодец в одну клетку: только стоячая палка
    fillField(field, Array(5).fill('####.#####'), LOOKS);
    for (let seed = 1; seed < 8; seed++) {
      setRandomSource(seededRandom(seed));
      const rules = { moves: 4, heldChance: 1 };
      expect(pickOrder(field, queue, targets([[4, 7]]), rules)).toEqual({ t: PIECE.I, left: 4, side: 'up' });
      expect(pickOrder(field, queue, targets([[4, 7]]), { ...rules, moves: 3 })).toBeNull();
    }
  });

  it('с нужной удачей первым просит отложенное', () => {
    const field = createField(10, 8);
    for (let seed = 1; seed < 8; seed++) {
      setRandomSource(seededRandom(seed));
      expect(pickOrder(field, queue, targets([[4, 7]]), { moves: 3, heldChance: 1 })!.t).toBe(PIECE.L);
    }
  });
});

it('съеденная фигура исчезает целиком, соседние блоки остаются', () => {
  const field = createField(6, 4);
  fillField(field, ['######'], LOOKS);
  place(field, { ...launch(field, PIECE.O, 'red', 7, 'down'), x: 0, y: 1 });
  expect(takePiece(field, 7)).toHaveLength(4);
  expect(field.blocks.flat().filter(Boolean)).toHaveLength(6);
});
