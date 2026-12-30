// Мусор снизу в бою, слабое отбивание и липкий крем.
import { beforeEach, describe, expect, it } from 'vitest';
import { BOSS_DAMAGE, BOSS_JUNK, BOSS_THROW } from '../src/domain/config/modes/boss-fight';
import { BOARD_ROWS } from '../src/domain/config/shared/board-size';
import { DIFFICULTIES, DIFFICULTY_KEYS } from '../src/domain/config/shared/difficulty-levels';
import { COLORS } from '../src/domain/config/shared/piece-shapes';
import type { Cell } from '../src/domain/types';
import { boss, game, run, settings } from '../src/domain/state/state';
import { junkPause } from '../src/domain/rules/boss';
import { holdPiece, spawnPiece } from '../src/domain/engine/lock';
import { resolve } from '../src/domain/engine/resolve';
import { LANDINGS } from '../src/domain/mechanics/bosses/boss-effects';
import { tickBoss } from '../src/domain/mechanics/bosses/boss';
import { tickRun } from '../src/domain/mechanics/run/run';
import { startRunBoss } from '../src/domain/mechanics/run/run-boss';
import { putPiece, startMatch } from './helpers';

const STEP = 100;
const BLUE = COLORS[5],
  RED = COLORS[4];
const junkRows = () => game.grid.filter(row => row.includes('junk')).length;

// бой без бросков; каждые pieceMs выходит новая фигура, иначе всё время одна
function wait(ms: number, pieceMs = Infinity) {
  for (let t = STEP, left = pieceMs; t <= ms; t += STEP) {
    boss.timer = BOSS_THROW.firstPauseMs;
    tickBoss(STEP);
    if ((left -= STEP) > 0) continue;
    game.pieces++;
    left = pieceMs;
  }
}

beforeEach(() => {
  settings.bossLevel = 'normal';
  startMatch('boss');
});

describe('мусор снизу', () => {
  it('чем сильнее босс и выше сложность, тем чаще', () => {
    expect([junkPause('clown'), junkPause('king')]).toEqual(DIFFICULTIES.normal.boss.junkMs);
    expect(junkPause('octopus')).toBe(17500);
    const byLevel = DIFFICULTY_KEYS.map(key => {
      settings.bossLevel = key;
      return junkPause('clown');
    });
    expect(byLevel).toEqual([...byLevel].sort((a, b) => b - a));
  });

  it('без затягивания ряд приходит точно по таймеру', () => {
    wait(19900, 2000);
    expect(junkRows()).toBe(0);
    wait(100, 2000);
    expect(junkRows()).toBe(1);
    wait(20000, 2000);
    expect(junkRows()).toBe(2);
  });

  it('фигура в игре дольше 6 секунд: таймер идёт вдвое быстрее', () => {
    wait(BOSS_JUNK.stallMs);
    expect(boss.stallTold).toBe(false);
    wait(7000); // осталось 14 секунд
    expect([junkRows(), boss.stallTold]).toEqual([1, true]);
  });

  it('новая фигура возвращает обычную скорость, а Hold нет', () => {
    holdPiece();
    spawnPiece();
    wait(8000);
    const fast = boss.junkLeft;
    holdPiece();
    wait(1000);
    expect(boss.junkLeft).toBe(fast - 2000);
    spawnPiece();
    wait(1000);
    expect(boss.junkLeft).toBe(fast - 3000);
  });

  it('только отбивать невыгодно: до победы успеет подняться половина поля', () => {
    const hits = Math.ceil(boss.maxHp / BOSS_DAMAGE.deflect);
    const fightMs = hits * DIFFICULTIES.normal.boss.throwMs; // отбито всё
    const rowsUp = (fightMs / junkPause('clown')) * BOSS_JUNK.faster;
    expect(BOSS_DAMAGE.deflect).toBeLessThan(BOSS_DAMAGE.rows[1]);
    expect(rowsUp).toBeGreaterThan(BOARD_ROWS / 2);
  });

  it('в забеге на «Сложном» в бою работает только таймер босса', () => {
    startMatch('rogue');
    Object.assign(run, { level: 'hard', phase: 'boss' });
    startRunBoss();
    run.risingLeft = 1;
    tickRun(1000);
    expect([junkRows(), run.risingLeft]).toEqual([0, 1]);
    boss.junkLeft = 1;
    tickBoss(STEP);
    expect(junkRows()).toBe(1);
  });
});

describe('крем', () => {
  const EMPTY = (): Cell[] => Array<Cell>(10).fill(null);
  const setRows = (...rows: Cell[][]) => {
    game.grid = [...Array.from({ length: BOARD_ROWS - rows.length }, EMPTY), ...rows];
  };
  const row = (n: number) => game.grid.at(-n)!;
  const gluedCells = () => game.grid.flat().filter(c => c?.startsWith('gl'));

  beforeEach(() => putPiece(1, 4, 0));

  it('крайние клеят соседа сбоку, средний блок под собой', () => {
    const top = EMPTY();
    top[2] = top[6] = BLUE;
    setRows(top, [...Array<Cell>(9).fill(RED), null]);
    LANDINGS.cake!(3);
    expect(row(2).slice(2, 7)).toEqual(['gl' + BLUE, 'cream', 'cream', 'cream', 'gl' + BLUE]);
    expect(row(1)[4]).toBe('gl' + RED);
    expect(gluedCells()).toHaveLength(3);
  });

  it('на пустом поле клеить нечего', () => {
    setRows();
    LANDINGS.cake!(0);
    expect(row(1).slice(0, 4)).toEqual(['cream', 'cream', 'cream', null]);
    expect(gluedCells()).toEqual([]);
  });

  it('бомбу, кристалл и живой блок не клеит', () => {
    const bottom: Cell[] = ['bomb', 'hard', 'ice', ...Array<Cell>(7).fill(null)];
    setRows(bottom);
    LANDINGS.cake!(0);
    expect(row(1)).toEqual(bottom);
  });

  it('первый ряд оставляет крем и склеенные, второй убирает всё', () => {
    setRows(['gl' + BLUE, 'cream', ...Array<Cell>(8).fill('junk')]);
    resolve();
    expect(row(1)).toEqual([BLUE, 'crumb', ...Array<Cell>(8).fill(null)]);
    expect(game.lines).toBe(1);
    row(1).fill('junk', 2);
    resolve();
    expect(game.grid.flat().filter(Boolean)).toEqual([]);
    expect(game.lines).toBe(2);
  });

  it('склеенная радужная клетка срабатывает только со второго раза', () => {
    const above = EMPTY();
    above[9] = BLUE;
    setRows(above, ['glrb' + BLUE, 'cream', ...Array<Cell>(8).fill('junk')]);
    resolve();
    expect(game.grid.flat()).toContain(BLUE);
    row(1).fill('junk', 2);
    resolve();
    expect(game.grid.flat()).not.toContain(BLUE);
  });

  it('склеенный блок не попадает в цветной взрыв', () => {
    setRows([null, ...Array<Cell>(8).fill(BLUE), null], ['gl' + BLUE, ...Array<Cell>(8).fill(BLUE), null]);
    resolve();
    expect(game.grid.flat().filter(Boolean)).toEqual(['gl' + BLUE]);
  });
});
