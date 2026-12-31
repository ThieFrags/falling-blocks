// Правила, которые можно проверить без браузера. Если тест упал при переносе, поведение изменилось.
import { beforeEach, describe, expect, it } from 'vitest';
import type { FloorSet } from '../src/domain/types';
import { DIFFICULTIES, DIFFICULTY_KEYS } from '../src/domain/config/shared/difficulty-levels';
import { COLORS } from '../src/domain/config/shared/piece-shapes';
import { comboRoomMoves, digRoomRows, rowsRoomRows, surviveRoomMs } from '../src/domain/content/cards';
import { climb, game, landing, quiz, run } from '../src/domain/state/state';
import { climbRules } from '../src/domain/rules/climb';
import { fallInterval, setSpeedBase, updateLevel } from '../src/domain/rules/difficulty';
import { clusters, junkRow, removeCells } from '../src/domain/engine/board';
import { lockDelay } from '../src/domain/engine/landing';
import { rotatePiece } from '../src/domain/engine/movement';
import { collides, createPiece } from '../src/domain/engine/pieces';
import { pushJunkRows } from '../src/domain/mechanics/field/garbage';
import { rollQuizLock } from '../src/domain/mechanics/questions/quiz';
import { shopPrice } from '../src/domain/mechanics/rewards/shop';

beforeEach(() => {
  Object.assign(game, {
    state: 'play',
    mode: 'classic',
    lines: 0,
    grid: Array.from({ length: 20 }, () => Array(10).fill(null)),
  });
  Object.assign(run, {
    active: false,
    climb: false,
    rules: null,
    floor: 1,
    cards: {},
    relics: [],
    trophies: [],
    heartsBought: 0,
  });
  Object.assign(climb, { levels: {} });
});

describe('скорость', () => {
  it('без выбора сложности растёт каждые 10 рядов', () => {
    setSpeedBase(1);
    const speeds = [0, 10, 20, 30].map(lines => {
      game.lines = lines;
      updateLevel();
      return Math.round(fallInterval());
    });
    expect(speeds).toEqual([800, 680, 578, 491]);
  });
});

describe('фиксация', () => {
  it('ждёт полсекунды, а на вопросе пять', () => {
    expect(lockDelay()).toBe(500);
    game.state = 'quiz';
    expect(lockDelay()).toBe(5000);
  });
  it('растёт от причмочки и мастерской', () => {
    Object.assign(run, { active: true, climb: true, cards: { patience: 3 } });
    Object.assign(climb, { levels: { grip: 2 } });
    expect(lockDelay()).toBe(500 + 600 + 200);
  });
});

describe('фигуры', () => {
  it('четыре поворота возвращают фигуру на место', () => {
    for (const t of [0, 2, 3, 4, 5, 6])
      for (const dir of [1, -1]) {
        Object.assign(game, { piece: { ...createPiece(t), y: 8 } });
        Object.assign(landing, { piece: null });
        const before = JSON.stringify(game.piece);
        for (let i = 0; i < 4; i++) rotatePiece(dir);
        expect(JSON.stringify(game.piece)).toBe(before);
      }
  });
  it('упирается в стены, дно и блоки', () => {
    const { m } = createPiece(1);
    expect(collides(m, -1, 5)).toBe(true);
    expect(collides(m, 9, 5)).toBe(true);
    expect(collides(m, 4, 19)).toBe(true);
    expect(collides(m, 4, 18)).toBe(false);
  });
});

describe('поле', () => {
  it('считает соседей по бокам, а не по диагонали', () => {
    const grid = game.grid as (string | null)[][];
    grid[19][0] = grid[19][1] = grid[18][2] = COLORS[0];
    expect(
      clusters()
        .map((g: unknown[]) => g.length)
        .sort(),
    ).toEqual([1, 2]);
  });
  it('после взрыва столбец оседает', () => {
    const grid = game.grid as (string | null)[][];
    grid[17][3] = COLORS[1];
    grid[19][3] = COLORS[0];
    removeCells([[3, 19]]);
    expect(grid[18][3]).toBe(COLORS[1]);
    expect(grid[17][3]).toBe(null);
  });
  it('в мусорном ряду одна дырка, с «Молью» все друг под другом', () => {
    const holes = () => game.grid.filter(r => r.includes('junk')).map(r => r.indexOf(null));
    const clear = () => (game.grid = game.grid.map(r => r.map(() => null)));
    expect(junkRow().filter((c: string | null) => !c)).toHaveLength(1);
    clear();
    pushJunkRows(8);
    expect(new Set(holes()).size).toBeGreaterThan(1);
    Object.assign(run, { active: true, cards: { holey: 1 } });
    clear();
    pushJunkRows(8);
    expect(holes()).toHaveLength(8);
    expect(new Set(holes()).size).toBe(1);
  });

  it('«Моль» второго уровня съедает каждый третий мусорный ряд', () => {
    Object.assign(run, { active: true, cards: { holey: 2 }, junkRaised: 0 });
    game.grid = game.grid.map(r => r.map(() => null));
    const rows = Array.from({ length: 6 }, () => {
      pushJunkRows(1);
      return game.grid.filter(r => r.includes('junk')).length;
    });
    expect(rows).toEqual([1, 2, 2, 3, 4, 4]);
  });
});

describe('рогалик и «Подъём»', () => {
  it('цены в лавке растут с этажом', () => {
    Object.assign(run, { active: true });
    expect(shopPrice('card')).toBe(4);
    run.floor = 4;
    expect(shopPrice('card')).toBe(16);
    Object.assign(run, { cards: { discount: 2 } });
    expect(shopPrice('card')).toBe(10);
  });
  it('цели комнат растут с этажом, на «Кошмаре» и в «Подъёме» мягче', () => {
    const goals = (level: FloorSet) =>
      [rowsRoomRows, digRoomRows, comboRoomMoves, surviveRoomMs].map(goal =>
        [1, 2, 3, 4, 5, 6].map(floor => goal(floor, level)),
      );
    expect(goals('steep')).toEqual([
      [8, 10, 12, 14, 16, 18],
      [6, 7, 7, 8, 9, 10],
      [3, 4, 4, 5, 5, 6],
      [40000, 44000, 48000, 52000, 56000, 60000],
    ]);
    expect(goals('gentle')).toEqual([
      [6, 7, 8, 9, 10, 11],
      [5, 5, 6, 7, 8, 8],
      [3, 3, 3, 4, 4, 4],
      Array(6).fill(50000),
    ]);
    expect(DIFFICULTY_KEYS.map(key => DIFFICULTIES[key].run.floors)).toEqual([
      'steep',
      'steep',
      'steep',
      'gentle',
    ]);
    expect(climbRules(10).run.floors).toBe('gentle');
  });
  it('усложнения ступеней складываются', () => {
    const first = climbRules(1),
      last = climbRules(10);
    expect(first).toMatchObject({ startLevel: 1, prankPace: 1, shop: 1, rage: false });
    expect(last).toMatchObject({
      startLevel: 2,
      prankPace: 0.5,
      shop: 1.5,
      steal: true,
      cursed: true,
      rage: true,
    });
    expect(last.run.rising).toBe(20000);
    expect(climbRules(1)).toEqual(first); // основа не портится
  });
});

describe('вопросы', () => {
  it('замок выпадает примерно на каждой четвёртой фигуре', () => {
    quiz.dry = 0;
    let locks = 0;
    for (let i = 0; i < 40000; i++) if (rollQuizLock()) locks++;
    expect(locks / 40000).toBeGreaterThan(0.23);
    expect(locks / 40000).toBeLessThan(0.28);
  });
});
