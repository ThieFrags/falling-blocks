import { describe, expect, it } from 'vitest';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import { createField, fillField, isFree, putBlock } from '../src/domain/arena/field';
import {
  type FieldBody,
  bodyCells,
  bodyCenter,
  sideCells,
  standBody,
} from '../src/domain/arena/mechanics/body-in-field';
import { growthPlaces, hardenBud, pickBud, shedGrowths } from '../src/domain/arena/mechanics/body-growth';
import { canStand, freeSpots, moveBody, pickSpot } from '../src/domain/arena/mechanics/body-jump';
import { isCaught, trapMarks } from '../src/domain/arena/mechanics/side-trap';
import { drawnField } from './arena-helpers';

const LOOKS = { '#': 'junk' };
const RULES = { topRows: 3, minDistance: 2, wallGap: 1 };
const makeBody = (x: number, y: number): FieldBody => ({ x, y, width: 3, height: 3, growths: [] });
function scene(rows: string[], body: FieldBody) {
  const field = createField(rows[0].length, rows.length);
  fillField(field, rows, LOOKS);
  standBody(field, body);
  return field;
}

describe('тело в поле', () => {
  it('занимает клетки вместе с наростами, бока считаются от прямоугольника', () => {
    const body = { ...makeBody(1, 1), growths: [[3, 0]] as [number, number][] };
    const field = scene(Array(5).fill('.....'), body);
    expect(drawnField(field)).toEqual(['.....', '.BBBB', '.BBB.', '.BBB.', '.....']);
    expect(sideCells(body, 'left')).toEqual([
      [0, 1],
      [0, 2],
      [0, 3],
    ]);
    expect(sideCells(body, 'down')[1]).toEqual([2, 4]);
    expect(bodyCenter(body)).toEqual([2, 2]);
  });
});

describe('прыжок', () => {
  it('только в свободную область и не выше запретных рядов', () => {
    const body = makeBody(0, 5);
    const field = scene(
      ['.......', '.......', '.......', '.......', '...#...', '.......', '.......', '.......'],
      body,
    );
    const spots = freeSpots(field, body, RULES.topRows).map(String);
    expect(spots).toEqual(['0,3', '4,3', '0,4', '4,4', '0,5', '1,5', '2,5', '3,5', '4,5']);
    expect(canStand(field, body, [3, 4], RULES.topRows)).toBe(false);
  });

  it('выбирает место с опорой и открытым небом, не вплотную к стене', () => {
    setRandomSource(seededRandom(3));
    const body = makeBody(0, 9);
    const field = scene(Array(12).fill('..........'), body);
    for (let i = 0; i < 20; i++) {
      const [x, y] = pickSpot(field, body, RULES)!;
      expect(y).toBe(9);
      expect(x).toBeGreaterThanOrEqual(2);
      expect(x).toBeLessThanOrEqual(6);
    }
  });

  it('на одинокий столбик не лезет: сбоку к нему было бы не подобраться', () => {
    const body = makeBody(6, 9);
    const field = scene([...Array(7).fill('..........'), ...Array(5).fill('..#.......')], body);
    for (let seed = 1; seed < 12; seed++) {
      setRandomSource(seededRandom(seed));
      expect(pickSpot(field, body, RULES)![1]).toBe(9);
    }
  });

  it('блоки на месте не трогает, а без площадки остаётся', () => {
    const body = makeBody(0, 3);
    const field = scene(['.......', '.......', '.......', '...#...', '...#...', '...#...'], body);
    const before = field.blocks.flat().filter(Boolean).length;
    expect(pickSpot(field, body, RULES)).toEqual([4, 3]);
    moveBody(field, body, [4, 3]);
    expect(drawnField(field)[4]).toBe('...#BBB');
    expect(field.blocks.flat().filter(Boolean)).toHaveLength(before);
    putBlock(field, [1, 4], 'junk');
    expect(pickSpot(field, body, RULES)).toBeNull();
  });
});

describe('нарост', () => {
  it('растёт у краёв боков, не на запретном боку, не больше предела', () => {
    const body = makeBody(2, 4);
    const field = scene(Array(8).fill('.......'), body);
    const rules = { max: 2, topRows: 3, keepSide: 'up' as const };
    const places = growthPlaces(field, body, rules).map(String);
    // сверху не растёт: там пасть; середины боков свободны под метки
    expect(places.sort()).toEqual(['-1,0', '-1,2', '0,3', '2,3', '3,0', '3,2']);
    for (let i = 0; i < 2; i++) expect(hardenBud(field, body, pickBud(field, body, rules)!)).toBe(true);
    expect(pickBud(field, body, rules)).toBeNull();
    expect(bodyCells(body)).toHaveLength(11);
    expect(shedGrowths(field, body)).toHaveLength(2);
    expect(field.body.size).toBe(9);
  });

  it('почка лопается, если её место заняли', () => {
    const body = makeBody(2, 4);
    const field = scene(Array(8).fill('.......'), body);
    putBlock(field, [5, 4], 'junk');
    expect(hardenBud(field, body, [3, 0])).toBe(false);
    expect(body.growths).toEqual([]);
  });
});

describe('ловушка', () => {
  it('по метке у середины каждого бока; пол и стена закрывают', () => {
    const body = makeBody(0, 2);
    const field = scene(['.....', '.#...', '.....', '.....', '.....'], body);
    expect(trapMarks(field, body).map(m => [m.side, m.isShut])).toEqual([
      ['down', true],
      ['left', true],
      ['up', true],
      ['right', false],
    ]);
    expect(isCaught(field, body)).toBe(false);
    putBlock(field, [3, 3], 'junk');
    expect(isCaught(field, body)).toBe(true);
    expect(isFree(field, 3, 2)).toBe(true); // соседние клетки бока закрывать не нужно
  });
});
