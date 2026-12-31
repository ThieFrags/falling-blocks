// «Крепкий мусор», пятая ступень «Подъёма»: каждый третий ряд в комнате с кристаллом.
import { beforeEach, describe, expect, it } from 'vitest';
import type { RoomType } from '../src/domain/types';
import { climb, game, run } from '../src/domain/state/state';
import { clearRows } from '../src/domain/engine/resolve';
import { pushJunkRows, raiseGarbage } from '../src/domain/mechanics/field/garbage';
import { field, startMatch } from './helpers';

const STEP = 5;
function climbTo(step: number, room: RoomType | null) {
  Object.assign(climb, { step, levels: {} });
  startMatch('climb');
  game.grid = game.grid.map(row => row.map(() => null));
  Object.assign(run, room ? { phase: 'room', type: room } : { phase: 'boss' });
}
const crystals = () => field().map(row => row.filter(cell => cell === 'hard').length);

beforeEach(() => Object.assign(climb, { step: 1 }));

describe('«Крепкий мусор»', () => {
  it('каждый третий ряд с одним кристаллом, дырка тоже одна', () => {
    climbTo(STEP, 'rows');
    for (let i = 0; i < 6; i++) raiseGarbage(1);
    expect(crystals().slice(-6)).toEqual([0, 0, 1, 0, 0, 1]);
    for (const row of field().slice(-6)) expect(row.filter(cell => !cell)).toHaveLength(1);
  });

  it('ряд с кристаллом собирают дважды', () => {
    climbTo(STEP, 'rows');
    pushJunkRows(3);
    const last = field().length - 1;
    clearRows([last]);
    expect(field()[last].filter(Boolean)).toEqual(['crack']);
    clearRows([last]);
    expect(field()[last]).not.toContain('crack');
  });

  it.each([
    ['в «Раскопках»', STEP, 'dig'],
    ['в бою', STEP, null],
    ['на ступени ниже', STEP - 1, 'rows'],
  ] as const)('не действует %s', (_, step, room) => {
    climbTo(step, room);
    pushJunkRows(9);
    expect(crystals().every(n => n === 0)).toBe(true);
  });
});
