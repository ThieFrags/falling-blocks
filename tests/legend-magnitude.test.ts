import { describe, expect, it } from 'vitest';
import { MAGNITUDE, MAGNITUDE_LOOKS } from '../src/domain/config/modes/legend-magnitude';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { drainEvents, hit } from '../src/domain/arena/battle';
import { blockAt, fillField } from '../src/domain/arena/field';
import { act, createBattle, jumpToPhase } from '../src/domain/arena/legend';
import { stripLines } from '../src/domain/arena/mechanics/gray-strip';
import { placeOf } from '../src/domain/arena/mechanics/pinned-block';
import type { MagnitudeBattle } from '../src/domain/mechanics/legends/magnitude/turn-poles';
import { magnitude } from '../src/domain/mechanics/legends/magnitude/magnitude';
import { drawnField, putAndSettle, settle, startBattle } from './arena-helpers';

const LOOKS = { '#': 'red', '=': MAGNITUDE_LOOKS.strip };
const [CALM, STICKY] = MAGNITUDE.phases.map(p => p.piecesPerTurn);
const start = (options = {}) => startBattle(magnitude, options) as MagnitudeBattle;
const kinds = (battle: MagnitudeBattle) => drainEvents(battle).map(e => e.kind);

function openScene(id: string) {
  const scene = magnitude.scenes.find(s => s.id === id)!,
    battle = createBattle(magnitude);
  if (scene.phase) jumpToPhase(magnitude, battle, scene.phase);
  battle.steps = [];
  scene.set(battle);
  return settle(magnitude, battle);
}
const press = (battle: MagnitudeBattle, ...actions: Parameters<typeof act>[2][]) => {
  for (const action of actions) act(magnitude, battle, action);
  return settle(magnitude, battle);
};
const drop = (battle: MagnitudeBattle) => press(battle, 'drop');

describe('Магнитуда: смена полюсов', () => {
  it('обещанное число фигур вниз, потом столько же вверх; за две фигуры отсчёт', () => {
    const battle = start();
    const dirs: string[] = [],
      warnings: number[] = [];
    for (let i = 0; i < CALM * 2 + 1; i++) {
      dirs.push(battle.flyer!.dir);
      battle.field.blocks.forEach(row => row.fill(null)); // нужен только порядок сторон
      drainEvents(battle);
      drop(battle);
      if (drainEvents(battle).some(e => e.kind === 'warned')) warnings.push(i + 1);
    }
    expect(dirs).toEqual([...Array(CALM).fill('down'), ...Array(CALM).fill('up'), 'down']);
    expect(warnings).toEqual([CALM - 2, CALM - 1, CALM * 2 - 2, CALM * 2 - 1]);
  });

  it('«Дальше» и Hold показывают верную сторону', () => {
    const battle = start();
    battle.schedule.left = 1;
    battle.flyer!.dir = 'down';
    act(magnitude, battle, 'hold');
    magnitude.tick!(battle, 0);
    expect(battle.queue.held!.dir).toBe('up');
    expect(battle.queue.next[0].dir).toBe('up');
    drop(battle);
    expect(battle.flyer!.dir).toBe('up');
    act(magnitude, battle, 'hold');
    expect(battle.flyer!.dir).toBe('up');
  });

  it('столбец из заметки: дырка забита, столбец у потолка, между блоками та же клетка', () => {
    const battle = start();
    fillField(battle.field, ['#.........', '..........', '#.........', '#.........'], LOOKS);
    battle.schedule.left = 1;
    putAndSettle(magnitude, battle, PIECE.O, 8, 18);
    const column = battle.field.blocks.map(row => row[0]?.look ?? null);
    expect(column.slice(0, 5)).toEqual(['red', 'junk', 'red', 'red', null]);
    expect(blockAt(battle.field, 8, 3)).not.toBeNull();
  });

  it('сначала ряды игрока, потом дырки, потом перелёт; полоса от мусора не собирается и не бьёт', () => {
    const battle = start();
    // квадрат справа соберёт нижний ряд, а верхний с дыркой под блоком дополнит мусор
    fillField(battle.field, ['#.........', '.#######..', '########..'], LOOKS);
    battle.schedule.left = 1;
    drainEvents(battle);
    putAndSettle(magnitude, battle, PIECE.O, 8, 18);
    const order = kinds(battle).filter(k => k !== 'damaged' && k !== 'warned');
    expect(order).toEqual([
      'locked',
      'rowsLit',
      'cleared',
      'filling',
      'filled',
      'waking',
      'flipped',
      'spawned',
    ]);
    expect(battle.maxHp - battle.hp).toBe(10);
    expect(stripLines(battle.field, MAGNITUDE_LOOKS.strip)).toEqual([1]);
    expect(drawnField(battle.field).slice(0, 3)).toEqual(['#.........', '##########', '..........']);
  });

  it('без дырок мусора нет, но постройка всё равно улетает', () => {
    const battle = start();
    fillField(battle.field, ['####......'], LOOKS);
    battle.schedule.left = 1;
    drainEvents(battle);
    putAndSettle(magnitude, battle, PIECE.O, 8, 18);
    expect(kinds(battle)).not.toContain('filling');
    expect(drawnField(battle.field).slice(0, 2)).toEqual(['........##', '####....##']);
  });

  it('при полёте вверх ряд сдвигается к потолку', () => {
    const battle = openScene('column');
    drop(battle);
    battle.field.blocks.forEach(row => row.fill(null));
    battle.field.blocks[0] = battle.field.blocks[0].map((_, x) => (x < 8 ? { look: 'red', piece: 1 } : null));
    putAndSettle(magnitude, battle, PIECE.O, 8, 0, 'up');
    expect(drawnField(battle.field)[0]).toBe('........##');
    expect(drawnField(battle.field).slice(1).join('')).not.toContain('#');
  });
});

describe('Магнитуда: залипание', () => {
  it('во второй фазе полюса меняются чаще, и блок отмечен заранее', () => {
    const battle = start({ phase: 1 });
    expect(STICKY).toBeLessThan(CALM);
    expect(battle.schedule).toMatchObject({ left: STICKY, every: STICKY });
    fillField(battle.field, ['##......##'], LOOKS);
    battle.schedule.left = 3;
    putAndSettle(magnitude, battle, PIECE.O, 4, 18);
    expect(battle.schedule.left).toBe(2);
    expect(battle.pin).toMatchObject({ isStuck: false });
  });

  it('блок остаётся у пола, после первой фигуры догоняет постройку и сам закрывает ряд', () => {
    const battle = drop(openScene('pin'));
    expect(placeOf(battle.field, battle.pin!.block)).toEqual([9, 19]);
    expect(drawnField(battle.field).slice(0, 5)).toEqual([
      '....##....',
      '....##....',
      '##.#######',
      '##.######.',
      '..........',
    ]);
    // столбец до залипшего блока дырками не считается: он улетит раньше следующей смены
    expect(battle.holes.some(([x, y]) => x === 9 && y > 3)).toBe(false);
    const { hp } = battle;
    press(battle, 'cw', 'left', 'left', 'left', 'left', 'left', 'left', 'right', 'right');
    expect(battle.flyer!.m.flat().filter(Boolean)).toHaveLength(4);
    drop(battle);
    expect(battle.pin).toBeNull();
    expect(hp - battle.hp).toBe(24); // два ряда сразу
  });

  it('блок на пути фигур не отмечается: он гарантировал бы поражение', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const battle = start({ phase: 1, seed });
      fillField(battle.field, ['.########.', '.########.'], LOOKS);
      battle.schedule.left = 2;
      magnitude.beforeSpawn!(battle);
      const [x, y] = placeOf(battle.field, battle.pin!.block)!;
      expect(y).toBe(19); // выше по столбцу он заклинил бы постройку
      expect([1, 2, 7, 8]).toContain(x);
      battle.schedule.left = 1;
      putAndSettle(magnitude, battle, PIECE.O, 4, 16);
      expect(battle.status).toBe('play');
    }
  });

  it('безопасного блока нет: смена проходит без залипания', () => {
    const battle = start({ phase: 1 });
    fillField(battle.field, ['...####...'], LOOKS);
    battle.schedule.left = 1;
    magnitude.beforeSpawn!(battle);
    expect(battle.pin).toBeNull();
    putAndSettle(magnitude, battle, PIECE.O, 4, 17);
    expect(battle.status).toBe('play');
    expect(drawnField(battle.field)[2]).toBe('...####...');
  });
});

describe('Магнитуда: бой', () => {
  it('последний ход: палка снимает два ряда ценой полосы, кирка спасает поле', () => {
    const greedy = openScene('last-move');
    press(greedy, 'cw');
    for (let i = 0; i < 6; i++) act(magnitude, greedy, 'right');
    drop(greedy);
    expect(greedy.maxHp - greedy.hp).toBe(24);
    const junk = greedy.field.blocks.flat().filter(b => b?.look === MAGNITUDE_LOOKS.junk);
    expect(stripLines(greedy.field, MAGNITUDE_LOOKS.strip)).toHaveLength(1);
    expect(junk).toHaveLength(2); // третья дырка внутри полосы

    const careful = openScene('last-move');
    expect(careful.holes).toHaveLength(3);
    press(careful, 'left', 'power');
    expect(careful.pickaxes).toBe(MAGNITUDE.pickaxes - 1);
    expect(careful.holes).toEqual([]);
  });

  it('серая полоса уходит с соседним рядом, а следующая остаётся', () => {
    const battle = openScene('strip');
    for (let i = 0; i < 6; i++) act(magnitude, battle, 'right');
    drop(battle);
    expect(battle.maxHp - battle.hp).toBe(10);
    expect(stripLines(battle.field, MAGNITUDE_LOOKS.strip)).toHaveLength(1);
  });

  it('фаза, победа и поражение', () => {
    const battle = start();
    hit(battle, MAGNITUDE.hp / 2, 'test');
    drop(battle);
    expect([battle.phase, battle.schedule.every]).toEqual([1, STICKY]);
    hit(battle, MAGNITUDE.hp, 'test');
    expect(battle.status).toBe('won');

    const lost = start();
    fillField(lost.field, Array(20).fill('#........#'), LOOKS);
    fillField(lost.field, Array(19).fill('#########.'), LOOKS);
    lost.schedule.left = 1;
    putAndSettle(magnitude, lost, PIECE.O, 4, -1);
    expect(lost.status).toBe('lost');
  });

  it('каждый приём стенда доигрывает до следующей фигуры в любой фазе', () => {
    for (const phase of magnitude.phases.keys())
      for (const trick of magnitude.tricks) {
        const battle = start({ phase });
        drop(battle);
        trick.run(battle);
        settle(magnitude, battle);
        expect(battle.status).toBe('play');
        expect(battle.flyer!.dir).toBe(battle.schedule.dir);
      }
  });

  it('на вкладке «Облик» есть и дырки, и полоса, а во второй фазе ещё и отметка', () => {
    const shown = magnitude.phases.map((_, phase) => {
      const battle = createBattle(magnitude);
      if (phase) jumpToPhase(magnitude, battle, phase);
      magnitude.showcase(battle);
      return [battle.holes.length > 2, stripLines(battle.field, MAGNITUDE_LOOKS.strip).length, !!battle.pin];
    });
    expect(shown).toEqual([
      [true, 1, false],
      [true, 1, true],
    ]);
  });
});
