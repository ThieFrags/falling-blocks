import { PLAIN_SOUVENIRS } from '../src/domain/arena/mechanics/plain-souvenirs';
import { describe, expect, it } from 'vitest';
import { drainEvents } from '../src/domain/arena/battle';
import { fillField } from '../src/domain/arena/field';
import { type Legend, createBattle, tickBattle } from '../src/domain/arena/legend';
import { clearRowsWithStrips, stripLines, turnToStrips } from '../src/domain/arena/mechanics/gray-strip';
import { drawnField, settle } from './arena-helpers';

const GRAY = 'gray';
const LOOKS = { '#': 'red', '=': GRAY };
const training: Legend = {
  key: 'training',
  name: '',
  line: '',
  hp: 100,
  size: { width: 4, height: 6 },
  phases: [{ name: '', from: 1, rule: '', help: '' }],
  extra: () => ({}),
  resolve: () => {},
  souvenirs: PLAIN_SOUVENIRS,
  showcase: () => {},
  tricks: [],
  scenes: [],
};

// очистить ряды и вернуть поле, урон и порядок событий
function clearOn(rows: string[], dir: 'down' | 'up' = 'down') {
  const battle = createBattle(training);
  fillField(battle.field, rows, LOOKS);
  clearRowsWithStrips(battle, { look: GRAY, crackMs: 500, dir });
  while (battle.steps.length) tickBattle(training, battle, 50);
  const events = drainEvents(battle);
  return { rows: drawnField(battle.field), damage: training.hp - battle.hp, events: events.map(e => e.kind) };
}

describe('серая полоса', () => {
  it('сама не собирается и урона не даёт', () => {
    expect(clearOn(['#...', '====', '#.#.'])).toEqual({
      rows: ['....', '....', '....', '#...', '####', '#.#.'],
      damage: 0,
      events: [],
    });
  });

  it('трескается вместе с соседним рядом, урон только за ряд игрока', () => {
    const { rows, damage, events } = clearOn(['#...', '====', '####', '.#..']);
    expect(rows).toEqual(['....', '....', '....', '....', '#...', '.#..']);
    expect(damage).toBe(clearOn(['#...', '####', '.#..']).damage);
    expect(events).toEqual(['rowsLit', 'stripsBroken', 'cleared', 'damaged']);
  });

  it('трещина проходит только на один ряд', () => {
    expect(clearOn(['#...', '====', '====', '####']).rows).toEqual([
      '....',
      '....',
      '....',
      '....',
      '#...',
      '####',
    ]);
  });

  it('полосой становится только полный ряд, а с пробитой клеткой это снова обычный ряд', () => {
    const { field } = settle(training, createBattle(training));
    fillField(field, ['##.#', '####'], LOOKS);
    expect(turnToStrips(field, GRAY)).toEqual([5]);
    expect(turnToStrips(field, GRAY)).toEqual([]);
    expect(stripLines(field, GRAY)).toEqual([5]);
    field.blocks[5][0] = null;
    expect(stripLines(field, GRAY)).toEqual([]);
    field.blocks[5][0] = { look: 'red', piece: 7 };
    expect(stripLines(field, GRAY)).toEqual([]);
  });
});
