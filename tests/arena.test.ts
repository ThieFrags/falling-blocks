import { PLAIN_SOUVENIRS } from '../src/domain/arena/mechanics/plain-souvenirs';
import { describe, expect, it } from 'vitest';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { drainEvents, hit } from '../src/domain/arena/battle';
import { DIRECTIONS } from '../src/domain/arena/direction';
import { cellIndex, createField, fillField, putBlock, rectCells, setBody } from '../src/domain/arena/field';
import {
  advance,
  fits,
  flyerCells,
  landingOf,
  launch,
  place,
  rotate,
  rotateHalf,
  shift,
} from '../src/domain/arena/flight';
import { type Legend, act, createBattle, jumpToPhase } from '../src/domain/arena/legend';
import { clearLines, fullLines } from '../src/domain/arena/lines';
import { clearRows } from '../src/domain/arena/mechanics/clear-rows';
import { drawnField, settle, startBattle } from './arena-helpers';

const LOOKS = { '#': 'junk' };
const cellsText = (cells: number[][]) => cells.map(c => c.join()).sort();

describe('полёт', () => {
  it('с каждой стороны фигура входит у середины края и долетает до противоположного', () => {
    const field = createField(20, 20);
    const ends = DIRECTIONS.map(dir => {
      const flyer = launch(field, PIECE.O, 'red', 0, dir);
      expect(fits(field, flyer)).toBe(true);
      return cellsText(flyerCells(landingOf(field, flyer)));
    });
    expect(ends).toEqual([
      ['10,18', '10,19', '9,18', '9,19'],
      ['0,10', '0,9', '1,10', '1,9'],
      ['10,0', '10,1', '9,0', '9,1'],
      ['18,10', '18,9', '19,10', '19,9'],
    ]);
  });

  it('палка с любой стороны ложится поперёк полёта', () => {
    const field = createField(20, 20);
    for (const dir of DIRECTIONS) {
      const cells = flyerCells(landingOf(field, launch(field, PIECE.I, 'red', 0, dir)));
      const across = dir === 'down' || dir === 'up' ? 1 : 0;
      expect(new Set(cells.map(c => c[across])).size).toBe(1);
    }
  });

  it('четыре поворота в одну сторону возвращают фигуру, полуоборот равен двум', () => {
    const field = createField(20, 20);
    for (const dir of DIRECTIONS)
      for (let t = 0; t < 7; t++) {
        const flyer = launch(field, t, 'red', 0, dir);
        for (let i = 0; i < 6; i++) advance(field, flyer);
        const start = cellsText(flyerCells(flyer));
        const twice = { ...flyer };
        for (let i = 0; i < 4; i++) {
          rotate(field, flyer, 1);
          if (i === 1) {
            rotateHalf(field, twice);
            expect(cellsText(flyerCells(twice))).toEqual(cellsText(flyerCells(flyer)));
          }
        }
        expect(cellsText(flyerCells(flyer))).toEqual(start);
      }
  });

  it('тело босса и опора останавливают, опора места не занимает', () => {
    const field = createField(10, 20);
    setBody(field, rectCells(4, 10, 3, 3));
    expect(landingOf(field, launch(field, PIECE.O, 'red', 0, 'down')).y).toBe(8);
    field.body.clear();
    field.ledges.add(cellIndex(field, 4, 12));
    const flyer = landingOf(field, launch(field, PIECE.O, 'red', 0, 'down'));
    expect(flyer.y).toBe(11);
    place(field, flyer);
    expect(shift(field, landingOf(field, launch(field, PIECE.O, 'red', 1, 'down')), 1)).toBe(true);
  });
});

it('палка на опоре от разворота не проваливается под неё', () => {
  const field = createField(10, 20);
  for (let x = 0; x < 10; x++) field.ledges.add(cellIndex(field, x, 12));
  const lying = landingOf(field, launch(field, PIECE.I, 'red', 0, 'down')),
    before = flyerCells(lying);
  rotateHalf(field, lying);
  expect(Math.max(...flyerCells(lying).map(([, y]) => y))).toBeLessThanOrEqual(12);
  expect(before.every(([, y]) => y === 12)).toBe(true);
});

describe('ряды', () => {
  it('ряд через тело босса собран без его клеток, и блоки сквозь тело не падают', () => {
    const field = createField(5, 4);
    fillField(field, ['#....', '#.#..', '#....', '##.##'], LOOKS);
    setBody(field, [[2, 3]]);
    putBlock(field, [2, 2], 'junk');
    expect(fullLines(field)).toEqual([3]);
    clearLines(field, [3]);
    expect(drawnField(field)).toEqual(['.....', '#.#..', '#.#..', '#.B..']);
  });

  it('несколько рядов сразу закрываются в сторону любой опоры', () => {
    const field = createField(4, 4);
    fillField(field, ['#...', '####', '.#..', '####'], LOOKS);
    clearLines(field, [1, 3]);
    expect(drawnField(field)).toEqual(['....', '....', '#...', '.#..']);
    fillField(field, ['####', '.#..', '####', '...#'], LOOKS);
    clearLines(field, [0, 2], 'up');
    expect(drawnField(field)).toEqual(['.#..', '...#', '....', '....']);
  });
});

const training: Legend = {
  key: 'training',
  name: 'Учебный',
  line: '',
  hp: 100,
  size: { width: 10, height: 20 },
  phases: [
    { name: 'Первая', from: 1, rule: '', help: '' },
    { name: 'Вторая', from: 0.5, rule: '', help: '' },
    { name: 'Третья', from: 0.2, rule: '', help: '' },
  ],
  extra: () => ({}),
  resolve: battle => clearRows(battle),
  souvenirs: PLAIN_SOUVENIRS,
  showcase: () => {},
  tricks: [],
  scenes: [],
};
const kinds = (events: { kind: string }[]) => events.map(e => e.kind);

describe('ход боя', () => {
  it('сброс укладывает, собранный ряд бьёт босса, потом выходит новая фигура', () => {
    const battle = startBattle(training);
    fillField(battle.field, ['####...###'], LOOKS);
    battle.flyer = { ...launch(battle.field, PIECE.T, '#a874f2', 99, 'down'), x: 4 };
    drainEvents(battle);
    act(training, battle, 'half');
    rotateHalf(battle.field, battle.flyer);
    act(training, battle, 'drop');
    settle(training, battle);
    expect(kinds(drainEvents(battle))).toEqual(['slammed', 'locked', 'cleared', 'damaged', 'spawned']);
    expect(battle.hp).toBeLessThan(100);
  });

  it('фазы сменяются между фигурами и ни одна не пропускается', () => {
    const battle = startBattle(training);
    drainEvents(battle);
    hit(battle, 90, 'test');
    expect(battle.phase).toBe(0);
    act(training, battle, 'drop');
    settle(training, battle);
    expect(battle.phase).toBe(2);
    expect(drainEvents(battle).filter(e => e.kind === 'phase')).toHaveLength(2);
  });

  it('Hold меняет фигуру один раз за ход', () => {
    const battle = startBattle(training);
    const first = battle.flyer!.id;
    act(training, battle, 'hold');
    const second = battle.flyer!.id;
    expect(battle.queue.held!.id).toBe(first);
    act(training, battle, 'hold');
    expect(battle.flyer!.id).toBe(second);
    act(training, battle, 'drop');
    settle(training, battle);
    act(training, battle, 'hold');
    expect(battle.flyer!.id).toBe(first);
  });

  it('здоровье кончилось: победа; вход занят: поражение, а с бессмертием чистое поле', () => {
    const won = startBattle(training);
    hit(won, 500, 'test');
    expect(won.status).toBe('won');
    for (const isImmortal of [false, true]) {
      const battle = createBattle(training);
      battle.isImmortal = isImmortal;
      fillField(battle.field, Array(20).fill('###....###'), LOOKS);
      fillField(battle.field, Array(20).fill('####.#####'), LOOKS);
      settle(training, battle);
      expect(battle.status).toBe(isImmortal ? 'play' : 'lost');
      expect(battle.field.blocks.flat().some(Boolean)).toBe(!isImmortal);
    }
  });

  it('переход к фазе ставит её здоровье', () => {
    const battle = createBattle(training);
    jumpToPhase(training, battle, 2);
    expect([battle.phase, battle.hp]).toEqual([2, 20]);
  });
});
