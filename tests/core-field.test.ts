/** Ядро посреди поля: контур любого размера, поворот постройки, рост, уязвимая точка, пролёт мимо, часы угроз */
import { describe, expect, it } from 'vitest';
import type { Point } from '../src/domain/types';
import { blocksWhere, createField, isBody, putBlock } from '../src/domain/arena/field';
import { burstShell, isShellClosed } from '../src/domain/arena/mechanics/closed-shell';
import { type Core, placeCore, shellCells } from '../src/domain/arena/mechanics/core-body';
import { isFlyBy } from '../src/domain/arena/mechanics/fly-by';
import { growCore } from '../src/domain/arena/mechanics/grow-core';
import { spinField, spinPoint } from '../src/domain/arena/mechanics/spin-field';
import { countThreat, nextInPlan } from '../src/domain/arena/mechanics/threat-clock';
import { pickSpot } from '../src/domain/arena/mechanics/weak-spot';

function withCore(core: Core, cells: Point[] = []) {
  const field = createField(12, 12);
  placeCore(field, core);
  for (const cell of cells) putBlock(field, cell, 'junk');
  return field;
}
const middle: Core = { x: 4, y: 4, size: 4 };
const all = (field: ReturnType<typeof withCore>) => blocksWhere(field, () => true);

describe('контур', () => {
  it.each([1, 2, 4, 6])('у ядра %i×%i взрывается, только когда закрыт целиком, и чужого не берёт', size => {
    const core = { x: 2, y: 3, size },
      cells = shellCells(core);
    expect(new Set(cells.map(cell => cell.join())).size).toBe(4 * size + 4);
    const field = withCore(core, [...cells.slice(1), [11, 11]]);
    expect(isShellClosed(field, core)).toBe(false);
    putBlock(field, cells[0], 'junk');
    expect(isShellClosed(field, core)).toBe(true);
    expect(burstShell(field, core)).toHaveLength(cells.length);
    expect(all(field)).toHaveLength(1);
  });

  it('рост забирает только блоки под новым телом', () => {
    const field = withCore(middle, [...shellCells(middle), [6, 2]]);
    const { core, absorbed } = growCore(field, middle, 1);
    expect(core).toEqual({ x: 3, y: 3, size: 6 });
    expect(absorbed).toHaveLength(20);
    expect(all(field)).toMatchObject([{ x: 6, y: 2 }]);
    expect(isBody(field, 3, 3)).toBe(true);
  });
});

describe('поворот постройки', () => {
  it('верх уезжает направо, четыре четверти возвращают всё на место, обратный поворот отменяет', () => {
    const field = withCore(middle, [
      [5, 3],
      [0, 0],
      [11, 2],
    ]);
    const before = JSON.stringify(field.blocks);
    const [move] = spinField(field, 1).filter(({ fromX }) => fromX === 5);
    expect([move.x, move.y]).toEqual([8, 5]);
    expect(isBody(field, 4, 4) && isBody(field, 7, 7)).toBe(true);
    spinField(field, -1);
    expect(JSON.stringify(field.blocks)).toBe(before);
    for (let i = 0; i < 4; i++) spinField(field, 1);
    expect(JSON.stringify(field.blocks)).toBe(before);
    expect(spinPoint(12, spinPoint(12, [3, 1], 1), -1)).toEqual([3, 1]);
  });
});

it('уязвимая точка только там, куда можно долететь по прямой', () => {
  const roof: Point[] = [
    [4, 0],
    [5, 1],
    [7, 2],
  ];
  expect(pickSpot(withCore(middle, roof), middle, ['down'])).toEqual({ cell: [6, 3], dir: 'down' });
  expect(pickSpot(withCore(middle, [...roof, [6, 3]]), middle, ['down'])).toBeNull();
});

it('пролёт мимо: не коснулась ни ядра, ни блоков', () => {
  const missed: Point[] = [
    [0, 11],
    [1, 11],
  ];
  expect(isFlyBy(withCore(middle, missed), missed)).toBe(true);
  expect(isFlyBy(withCore(middle, [...missed, [2, 11]]), missed)).toBe(false);
  expect(isFlyBy(withCore(middle, [[4, 3]]), [[4, 3]])).toBe(false);
});

it('угроза одна за раз: передышка, план по кругу, отсчёт до удара', () => {
  const clock = { threat: null as { left: number } | null, threatStep: 0, rest: 1 };
  expect(nextInPlan(clock, ['a', 'b'])).toBeNull();
  countThreat(clock);
  expect(nextInPlan(clock, ['a', 'b'])).toBe('a');
  clock.threat = { left: 2 };
  expect(nextInPlan(clock, ['a', 'b'])).toBeNull();
  expect([countThreat(clock), countThreat(clock)]).toEqual(['warned', 'strike']);
  clock.threat = null;
  expect(['b', 'a']).toEqual([nextInPlan(clock, ['a', 'b']), nextInPlan(clock, ['a', 'b'])]);
});
