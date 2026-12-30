/** Хранитель времени: запись, бой часов, эхо, призрак прошлого и примеры из заметки. */
import { describe, expect, it } from 'vitest';
import { KEEPER } from '../src/domain/config/modes/legend-keeper';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { drainEvents, hit } from '../src/domain/arena/battle';
import { flyerCells } from '../src/domain/arena/flight';
import { act, createBattle, jumpToPhase } from '../src/domain/arena/legend';
import { mostDangerous } from '../src/domain/arena/mechanics/echo-choice';
import { keeper } from '../src/domain/mechanics/legends/keeper/keeper';
import {
  type KeeperBattle,
  forecastCopy,
  likelyEcho,
} from '../src/domain/mechanics/legends/keeper/keeper-copy';
import { drawnField, settle, startBattle } from './arena-helpers';

function scene(id: string) {
  const { phase = 0, set } = keeper.scenes.find(s => s.id === id)!,
    battle = createBattle(keeper);
  if (phase) jumpToPhase(keeper, battle, phase);
  battle.steps = [];
  set(battle);
  drainEvents(battle);
  return settle(keeper, battle);
}
const press = (battle: KeeperBattle, ...actions: Parameters<typeof act>[2][]) => {
  for (const action of actions) act(keeper, battle, action);
  return settle(keeper, battle);
};
// разные столбцы, чтобы ряды не собирались и поле не росло
const SIDES = ['left', 'right'] as const;
const drop = (battle: KeeperBattle, i: number) =>
  press(battle, ...Array<(typeof SIDES)[number]>(6).fill(SIDES[i % 2]), 'drop');
const kinds = (battle: KeeperBattle) => drainEvents(battle).map(e => e.kind);
const only = (list: string[], ...wanted: string[]) => list.filter(kind => wanted.includes(kind));
const bottom = (battle: KeeperBattle, rows: number) => drawnField(battle.field).slice(-rows);
const heightAt = (battle: KeeperBattle, x: number) => {
  const top = drawnField(battle.field).findIndex(row => row[x] === '#');
  return top < 0 ? 0 : 20 - top;
};

describe('фаза «Эхо»', () => {
  it('четыре хода записываются, часы бьют, копия падает через две фигуры, и всё с начала', () => {
    const battle = startBattle(keeper);
    drainEvents(battle);
    for (let i = 0; i < 4; i++) drop(battle, i);
    expect(only(kinds(battle), 'recorded', 'struck', 'copyFell')).toEqual([
      ...Array(4).fill('recorded'),
      'struck',
    ]);
    const { copy } = battle;
    expect(copy!.record).toBe(battle.cycle.tape.records[copy!.sector]);
    drop(battle, 4);
    expect(only(kinds(battle), 'recorded', 'copyFell')).toEqual([]);
    expect(battle.copy!.movesLeft).toBe(1);
    drop(battle, 5);
    expect(only(kinds(battle), 'recorded', 'copyFell', 'copyLanded', 'wiped')).toEqual([
      'copyFell',
      'copyLanded',
      'wiped',
    ]);
    expect([battle.copy, battle.cycle.tape.records]).toEqual([null, []]);
    drop(battle, 6);
    expect(battle.cycle.tape.records).toHaveLength(1);
  });

  it('знак опасности ещё до боя показывает, кого выберут часы', () => {
    const battle = startBattle(keeper);
    expect(likelyEcho(battle)).toBe(null);
    for (let i = 0; i < 3; i++) drop(battle, i);
    expect(likelyEcho(battle)).toBe(mostDangerous(battle.field, battle.cycle.tape.records));
    drop(battle, 3);
    expect(battle.copy).not.toBe(null);
    expect(likelyEcho(battle)).toBe(null);
  });

  it('подготовленный колодец: эхо палки собирает четыре ряда за игрока', () => {
    const battle = press(scene('well'), 'drop');
    expect(battle.hp).toBe(KEEPER.hp - 140);
    expect(drawnField(battle.field).join('')).not.toContain('#');
  });

  it('закрытый проход: та же палка встаёт на верхушку', () => {
    const battle = press(scene('well'), 'right', 'right', 'right', 'right', 'drop');
    expect(battle.hp).toBe(KEEPER.hp);
    expect(heightAt(battle, 9)).toBe(10);
  });

  it('высокий столбец можно спасти за подготовку', () => {
    const battle = scene('tower'),
      before = heightAt(battle, 0);
    expect([before, battle.copy!.sector]).toEqual([15, 2]);
    press(battle, 'cw', 'drop');
    expect(heightAt(battle, 0)).toBe(before - 4);
    press(battle, 'drop');
    expect(heightAt(battle, 0)).toBe(before - 4 + 2);
  });

  it('копия без места рассыпается: заранее видно, бой продолжается', () => {
    const battle = scene('cramped'),
      before = heightAt(battle, 0);
    expect(forecastCopy(battle)!.isCramped).toBe(true);
    drainEvents(battle);
    press(battle, 'drop');
    expect(kinds(battle)).toContain('copyBroke');
    expect([heightAt(battle, 0), battle.status]).toEqual([before, 'play']);
  });

  it('записывается та фигура, которая легла после обмена', () => {
    const battle = press(scene('swap'), 'hold', 'drop');
    expect(battle.queue.held!.t).toBe(PIECE.S);
    expect(battle.cycle.tape.records.at(-1)!.t).toBe(PIECE.O);
  });
});

describe('фаза «Призрак прошлого»', () => {
  it('начинается на половине здоровья, запись при этом стирается', () => {
    const battle = startBattle(keeper);
    drop(battle, 0);
    hit(battle, KEEPER.hp / 2, 'test');
    drop(battle, 1);
    expect(battle.phase).toBe(1);
    expect(battle.cycle).toEqual({ tape: { size: 4, records: [] }, turn: null, rest: 0 });
  });

  it('ходы 5–8 повторяют ходы 1–4 по порядку, сами в запись не попадают', () => {
    const battle = startBattle(keeper, { phase: 1 });
    battle.isImmortal = true;
    drainEvents(battle);
    for (let i = 0; i < 4; i++) drop(battle, i);
    const { records } = battle.cycle.tape,
      made = battle.moves;
    expect(only(kinds(battle), 'recorded', 'rewound', 'ghostOut')).toEqual([
      ...Array(4).fill('recorded'),
      'rewound',
      'ghostOut',
    ]);
    for (let i = 0; i < 4; i++) {
      expect(battle.copy).toEqual({ record: records[i], sector: i, movesLeft: 1 });
      drop(battle, i);
      expect(only(kinds(battle), 'locked', 'copyFell', 'recorded')).toEqual(['locked', 'copyFell']);
    }
    expect(battle.moves).toBe(made + 4); // копия это не ход игрока
    expect(battle.cycle.tape.records).toEqual([]);
    // передышка: часы не пишут, копий нет
    for (let i = 0; i < KEEPER.ghostRestMoves; i++) drop(battle, i);
    expect(only(kinds(battle), 'recorded', 'copyFell')).toEqual([]);
    drop(battle, 0);
    expect(battle.cycle.tape.records).toHaveLength(1);
  });

  it('видны две ближайшие копии: эта и набросок следующей', () => {
    const battle = scene('outplay'),
      { copy, nextCopy } = forecastCopy(battle)!;
    expect(flyerCells(copy)).toEqual([
      [0, 18],
      [1, 18],
      [0, 19],
      [1, 19],
    ]);
    expect(new Set(flyerCells(nextCopy!).map(([x]) => x))).toEqual(new Set([9]));
    press(battle, 'drop');
    expect(forecastCopy(battle)!.copy).toMatchObject({ x: nextCopy!.x, y: nextCopy!.y, m: nextCopy!.m });
  });

  it('обыграть самого себя: яму закрывает призрак, а палка встаёт на опущенный край', () => {
    const battle = scene('outplay');
    expect(bottom(battle, 2)).toEqual(['..########', '..########']);
    press(battle, 'drop');
    expect(battle.hp).toBe(KEEPER.hp / 2 - 48);
    expect(heightAt(battle, 9)).toBe(15);
    press(battle, 'left', 'left', 'left', 'left', 'drop');
    expect(battle.hp).toBe(KEEPER.hp / 2 - 72);
    expect(heightAt(battle, 9)).toBe(17);
  });

  it('если промедлить, та же палка достраивает башню почти до потолка', () => {
    const battle = press(scene('outplay'), 'drop');
    press(battle, 'drop');
    expect(heightAt(battle, 9)).toBe(19);
  });

  it('прогноз совпадает с тем, что вышло после быстрого сброса с очисткой', () => {
    const battle = scene('forecast'),
      expected = forecastCopy(battle)!;
    expect(expected.playerRows).toEqual([19]);
    press(battle, 'drop');
    const look = KEEPER.copy.look,
      copied = battle.field.blocks.flatMap((row, y) =>
        row.flatMap((block, x) => (block?.look === look ? [[x, y]] : [])),
      );
    expect(copied).toEqual(flyerCells(expected.copy));
  });

  it('прогноз верен для любой укладки, пока фигуру двигают', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const battle = startBattle(keeper, { phase: 1, seed });
      battle.isImmortal = true;
      for (let i = 0; i < 6; i++) drop(battle, i + seed);
      if (!battle.copy) continue;
      for (const action of ['cw', 'left', 'left'] as const) act(keeper, battle, action);
      const expected = forecastCopy(battle)!;
      drainEvents(battle);
      press(battle, 'drop');
      const landed = drainEvents(battle).find(e => e.kind === 'copyLanded');
      if (!expected.isCramped) expect(landed?.cells).toEqual(flyerCells(expected.copy));
    }
  });
});

describe('исход боя', () => {
  it('победа до падения копии: копия уже не падает', () => {
    const battle = scene('forecast');
    battle.hp = 1;
    drainEvents(battle);
    press(battle, 'drop');
    expect(battle.status).toBe('won');
    expect(kinds(battle)).not.toContain('copyFell');
  });

  it('копия перекрыла вход: это видно заранее, следующая фигура не выходит', () => {
    const battle = startBattle(keeper);
    keeper.scenes.find(s => s.id === 'cramped')!.set(battle);
    // копия буквы T встанет в середине под самый потолок
    battle.copy = { record: battle.cycle.tape.records[0], sector: 0, movesLeft: 1 };
    for (let y = 3; y < 16; y++)
      for (let x = 2; x < 6; x++) battle.field.blocks[y][x] = { look: 'junk', piece: -1 };
    battle.flyer!.x = 7;
    battle.queue.next[0].t = PIECE.O;
    expect(forecastCopy(battle)).toMatchObject({ isDeadly: true, isCramped: false });
    press(battle, 'drop');
    expect(battle.status).toBe('lost');
  });

  it('все приёмы и ситуации работают в обеих фазах и доигрываются', () => {
    for (const phase of [0, 1])
      for (const trick of keeper.tricks) {
        const battle = startBattle(keeper, { phase });
        trick.run(battle);
        settle(keeper, battle);
        press(battle, 'drop');
        expect(battle.status).toBe('play');
      }
  });
});
