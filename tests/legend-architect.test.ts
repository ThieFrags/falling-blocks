import { describe, expect, it } from 'vitest';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { ARCHITECT, DECK, FIRST_DEMOLISH_LOCKS, SECTION } from '../src/domain/config/modes/legend-architect';
import { seededRandom } from '../src/domain/common/random';
import { drainEvents, hit } from '../src/domain/arena/battle';
import { cellAt, fillField } from '../src/domain/arena/field';
import { fits, flyerCells, launch } from '../src/domain/arena/flight';
import { act, createBattle, jumpToPhase } from '../src/domain/arena/legend';
import { looseFragments } from '../src/domain/arena/mechanics/collapse';
import { widestPassage } from '../src/domain/arena/mechanics/ledges';
import { sectionCuts } from '../src/domain/arena/mechanics/section-shift';
import { architect } from '../src/domain/mechanics/legends/architect/architect';
import { outlookOf } from '../src/domain/mechanics/legends/architect/architect-outlook';
import {
  type ArchitectBattle,
  pickScaffold,
} from '../src/domain/mechanics/legends/architect/architect-works';
import { drawnField, putAndSettle, settle, startBattle } from './arena-helpers';

function openScene(id: string) {
  const battle = createBattle(architect),
    scene = architect.scenes.find(s => s.id === id)!;
  if (scene.phase) jumpToPhase(architect, battle, scene.phase);
  battle.steps = [];
  scene.set(battle);
  settle(architect, battle);
  drainEvents(battle);
  return battle;
}
function press(battle: ArchitectBattle, ...actions: Parameters<typeof act>[2][]) {
  for (const action of actions) act(architect, battle, action);
  settle(architect, battle);
}
const works = (battle: ArchitectBattle) => battle.plan.map(item => item.work.kind);
const cleared = (battle: ArchitectBattle) =>
  drainEvents(battle).flatMap(e => (e.kind === 'cleared' ? [e.lines] : []));

describe('примеры из заметки', () => {
  it('два хода: мост уходит в стену, квадрат закрывает оба ряда', () => {
    const battle = openScene('two-moves');
    press(battle, 'drop');
    expect(drawnField(battle.field).slice(-4)).toEqual([
      '....##....',
      '....##....',
      '..##..####',
      '..##..####',
    ]);
    press(battle, 'left', 'left', 'left', 'left', 'drop');
    expect(cleared(battle)).toEqual([2]);
    expect(drawnField(battle.field).join('')).not.toContain('#');
    expect(battle.deck.map(([x]) => x)).toEqual([6, 7, 8, 9]);
    expect(battle.hp).toBe(ARCHITECT.hp - 36);
  });

  it('мост роняет левую половину, правая вместе с новой фигурой стоит', () => {
    const battle = openScene('half-bridge');
    press(battle, 'drop');
    expect(cleared(battle)).toEqual([2]);
    expect(drawnField(battle.field).slice(11, 14)).toEqual(['...###....', '....#.....', '....###...']);
  });

  it('снос: вторая волна бьёт сильнее', () => {
    const battle = openScene('waves');
    press(battle, 'left', 'left', 'left', 'drop');
    const events = drainEvents(battle);
    expect(events.flatMap(e => (e.kind === 'wave' ? [[e.wave, e.lines]] : []))).toEqual([
      [1, 2],
      [2, 1],
    ]);
    // те же ряды обычной укладкой дали бы 24 и 10
    expect(events.flatMap(e => (e.kind === 'damaged' ? [e.points] : []))).toEqual([36, 20]);
  });

  it('сдвиг режет фигуру, и палка закрывает три ряда', () => {
    const battle = openScene('section-cut');
    const { work } = battle.plan[0];
    expect(work.kind === 'shift' && sectionCuts(battle.field, work.section)).toEqual([[8, 16]]);
    press(battle, 'cw', 'drop');
    expect(cleared(battle)).toEqual([3]);
  });

  it('леса не режут фигуру, вставшую поперёк чертежа', () => {
    const battle = openScene('spoiled-scaffold');
    press(battle, 'cw', 'drop');
    expect(battle.deck.map(([x]) => x)).toEqual([6, 7, 8, 9]);
  });
});

describe('чертёж', () => {
  it.each(architect.scenes.map(s => s.id).filter(id => id !== 'two-moves'))(
    '%s: предсказание совпадает с ходом',
    id => {
      const battle = openScene(id);
      const forecast = outlookOf(battle)!;
      press(battle, 'drop');
      const cells = forecast.blocks.filter(b => !b.isCleared).map(b => `${b.x},${b.y}`);
      const actual = battle.field.blocks.flatMap((row, y) => row.flatMap((b, x) => (b ? [`${x},${y}`] : [])));
      expect(cells.sort()).toEqual(actual.sort());
      expect(cleared(battle).reduce((a, b) => a + b, 0)).toBe(forecast.lines);
    },
  );

  it('и в случайной игре: предсказание верно, после хода ничего не висит', () => {
    let compared = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const battle = startBattle(architect, { phase: seed % 2, seed });
      battle.isImmortal = true;
      battle.maxHp = battle.hp = 1e6;
      const next = seededRandom(seed + 100);
      for (let turn = 0; turn < 40; turn++) {
        const side = next() < 0.5 ? 'left' : 'right';
        if (next() < 0.5) act(architect, battle, 'cw');
        for (let i = next(0, 6); i > 0; i--) act(architect, battle, side);
        const forecast = outlookOf(battle);
        drainEvents(battle);
        press(battle, 'drop');
        expect(looseFragments(battle.field)).toEqual([]);
        const events = drainEvents(battle);
        if (forecast?.locks !== 1 || events.some(e => e.kind === 'rescued' || e.kind === 'phase')) continue;
        compared++;
        const kept = forecast.blocks.filter(b => !b.isCleared);
        expect(kept.every(b => battle.field.blocks[b.y][b.x]?.look === b.look)).toBe(true);
        expect(battle.field.blocks.flat().filter(Boolean)).toHaveLength(kept.length);
      }
    }
    expect(compared).toBeGreaterThan(60);
  });

  it('клавиша чертежа только переключает вид', () => {
    const battle = startBattle(architect);
    const before = { ...battle.flyer! };
    act(architect, battle, 'power');
    expect(battle.isXray).toBe(true);
    expect(battle.flyer).toEqual(before);
  });
});

describe('ход боя', () => {
  // укладываем квадраты в разные столбцы, чтобы ничего не собиралось
  const lay = (battle: ArchitectBattle, turn: number) => {
    battle.field.blocks.forEach(row => row.fill(null));
    putAndSettle(architect, battle, PIECE.O, (turn * 2) % 8, 18);
  };

  it('первую платформу сносят через четыре укладки, дальше леса, мост, снос по кругу', () => {
    const battle = startBattle(architect);
    expect(battle.deck).toHaveLength(DECK.first.width);
    const seen: string[] = [];
    for (let turn = 0; turn < 20; turn++) {
      lay(battle, turn);
      if (turn === FIRST_DEMOLISH_LOCKS - 2) expect(battle.deck).toHaveLength(DECK.first.width);
      for (const e of drainEvents(battle)) if (e.kind === 'windup') seen.push(e.work.kind);
      if (turn === FIRST_DEMOLISH_LOCKS - 1) expect(battle.deck).toEqual([]);
    }
    expect(seen.slice(0, 6)).toEqual(['demolish', 'scaffold', 'bridge', 'demolish', 'scaffold', 'bridge']);
  });

  it('после половины здоровья чередует сдвиг и снос, предупреждая за две укладки', () => {
    const battle = startBattle(architect);
    hit(battle, ARCHITECT.hp / 2, 'test');
    lay(battle, 0);
    expect(battle.phase).toBe(1);
    const seen: string[] = [];
    for (let turn = 0; turn < 12; turn++) {
      if (works(battle).includes('shift'))
        expect(battle.plan.find(p => p.work.kind === 'shift')!.notice).toBe(2);
      battle.field.blocks.forEach(row => row.fill(null));
      fillField(battle.field, ['#.#.#.#.#.', '.#.#.#.#.#'], { '#': 'junk' });
      putAndSettle(architect, battle, PIECE.O, 4, 16);
      for (const e of drainEvents(battle))
        if (e.kind === 'windup' && e.work.kind !== 'scaffold') seen.push(e.work.kind);
    }
    expect(seen.slice(0, 4)).toEqual(['shift', 'demolish', 'shift', 'demolish']);
  });

  it('опоры не заходят в верхние ряды, а рядом остаётся проход', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const battle = startBattle(architect, { seed });
      const height = 1 + (seed % 9);
      fillField(battle.field, Array(height).fill('####.#####'), { '#': 'junk' });
      const work = pickScaffold(battle.field)!;
      expect(work.kind === 'scaffold' && work.cells.every(([, y]) => y >= SECTION.freeTopRows)).toBe(true);
      const row = work.kind === 'scaffold' ? work.cells[0][1] : 0;
      expect(
        widestPassage(battle.field, work.kind === 'scaffold' ? work.cells : [], row),
      ).toBeGreaterThanOrEqual(DECK.passageCells);
    }
  });

  it('места нет: леса не объявляет, и бой идёт дальше', () => {
    const battle = startBattle(architect);
    fillField(battle.field, Array(14).fill('####.#####'), { '#': 'junk' });
    expect(pickScaffold(battle.field)).toBeNull();
    Object.assign(battle, { deck: [], plan: [] });
    battle.field.ledges.clear();
    putAndSettle(architect, battle, PIECE.O, 0, 4);
    expect([battle.status, works(battle)]).toEqual(['play', []]);
  });

  it('вбок сквозь край опоры фигура не проходит', () => {
    const battle = startBattle(architect);
    const [x, y] = cellAt(battle.field, Math.min(...battle.field.ledges));
    Object.assign(battle.flyer!, { t: PIECE.O, m: [[1, 1], [1, 1]], x: x - 2, y }); // prettier-ignore
    act(architect, battle, 'right');
    expect(battle.flyer!.x).toBe(x - 2);
    battle.flyer!.y = y - 1;
    act(architect, battle, 'right');
    expect(battle.flyer!.x).toBe(x - 1);
  });

  it('палка, лежащая на опоре, не проваливается сквозь неё от поворота', () => {
    const battle = startBattle(architect);
    const [, row] = cellAt(battle.field, Math.min(...battle.field.ledges));
    battle.flyer = { ...launch(battle.field, PIECE.I, 'red', 99, 'down'), y: row - 1 };
    for (const action of ['half', 'cw', 'ccw'] as const) {
      act(architect, battle, action);
      expect(flyerCells(battle.flyer!).every(([, y]) => y <= row)).toBe(true);
    }
  });

  it('приёмы кнопкой не ломают ход: фигура остаётся на свободном месте', () => {
    for (const phase of [0, 1]) {
      const battle = startBattle(architect, { phase });
      fillField(battle.field, Array(6).fill('##.#.###.#'), { '#': 'junk' });
      for (const trick of architect.tricks) {
        trick.run(battle);
        settle(architect, battle);
        expect(battle.stage).toBe('flight');
        expect(fits(battle.field, battle.flyer!)).toBe(true);
      }
    }
  });

  it('победа обрушением и поражение у занятого входа', () => {
    const battle = openScene('waves');
    battle.hp = 30;
    press(battle, 'left', 'left', 'left', 'drop');
    expect(battle.status).toBe('won');
    const lost = startBattle(architect);
    fillField(lost.field, Array(20).fill('####.#####'), { '#': 'junk' });
    settle(architect, lost);
    lost.stage = 'ready';
    lost.flyer = null;
    settle(architect, lost);
    expect(lost.status).toBe('lost');
  });
});
