// Приёмы боссов на засечках здоровья, подмена фигуры и редкие предметы.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BOSS_DAMAGE, BOSS_JUNK, BOSS_RAGE, BOSS_THROW } from '../src/domain/config/modes/boss-fight';
import { CLIMB_RULES } from '../src/domain/config/modes/climb-steps';
import { BOSS_TRICK, PIECE_SWAP } from '../src/domain/config/modes/boss-tricks';
import { ACHIEVEMENT_GOALS } from '../src/domain/config/shared/achievement-goals';
import { DIFFICULTIES, DIFFICULTY_KEYS } from '../src/domain/config/shared/difficulty-levels';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { BOSSES, BOSS_ORDER } from '../src/domain/content/bosses';
import { listen } from '../src/domain/events/events';
import type { Listeners } from '../src/domain/events/events';
import type { BossKey } from '../src/domain/types';
import { storage } from '../src/domain/ports/ports';
import { boss, game, progress, run, settings } from '../src/domain/state/state';
import { isEnraged, notchShares } from '../src/domain/rules/boss';
import { createPiece } from '../src/domain/engine/pieces';
import { spawnPiece } from '../src/domain/engine/lock';
import {
  bounceItem,
  damageBoss,
  defeatBoss,
  enterBoss,
  healBoss,
  moveItem,
  throwItem,
  tickBoss,
} from '../src/domain/mechanics/bosses/boss';
import { stolenTrick } from '../src/domain/mechanics/bosses/boss-tricks';
import { achieve } from '../src/domain/mechanics/match/achievements';
import { startMatch } from './helpers';

const { I, O, T, S, Z, J } = PIECE;
const STEP = 50;
const { warningMs, restMs } = BOSS_TRICK;
const shapes = () => game.queue.map(p => p.t);
const setQueue = (...queue: number[]) => (game.queue = queue.map(t => createPiece(t)));

const landed = vi.fn();
listen({ itemLanded: landed } as unknown as Listeners);
const tricks = () => landed.mock.calls.map(([kind]) => kind as string);

// без предметов и мусора: только приёмы
function wait(ms: number) {
  for (let t = 0; t < ms; t += STEP) {
    Object.assign(boss, { timer: BOSS_THROW.firstPauseMs, junkLeft: 60000 });
    tickBoss(STEP);
  }
}
// удар, после которого пройдено столько засечек
const hitToNotch = (n: number) => damageBoss(boss.hp - Math.floor(boss.maxHp * notchShares()[n - 1]));
const fight = (key: BossKey) => {
  enterBoss(key, vi.fn());
  landed.mockClear();
};

beforeEach(() => {
  settings.bossLevel = 'normal';
  startMatch('boss');
  landed.mockClear();
});

describe('засечки', () => {
  it('чем выше сложность, тем больше: от 4 до 8', () => {
    expect(DIFFICULTY_KEYS.map(key => DIFFICULTIES[key].boss.notches)).toEqual([4, 5, 6, 8]);
    expect(CLIMB_RULES.boss.notches).toBe(6);
  });

  it('стоят через равные доли, без краёв', () => {
    settings.bossLevel = 'easy';
    expect(notchShares().map(share => Math.round(share * 100))).toEqual([80, 60, 40, 20]);
  });

  it('до первой засечки босс ничего не вешает', () => {
    fight('monkey');
    hitToNotch(1);
    boss.hp++;
    fight('monkey');
    damageBoss(1);
    wait(20000);
    expect([boss.trick, tricks()]).toEqual([null, []]);
  });

  it('на засечке 2 секунды готовится и бьёт один раз', () => {
    fight('monkey');
    hitToNotch(1);
    wait(STEP);
    const { kind } = boss.trick!;
    expect(BOSSES.monkey.tricks).toContain(kind);
    wait(warningMs - STEP);
    expect(tricks()).toEqual([]);
    wait(STEP);
    expect(tricks()).toEqual([kind]);
    wait(60000);
    expect(tricks()).toHaveLength(1);
  });

  it('вылечился и снова ранен: старая засечка не срабатывает', () => {
    fight('monkey');
    hitToNotch(1);
    wait(warningMs + STEP);
    healBoss(boss.maxHp);
    hitToNotch(1);
    wait(60000);
    expect(tricks()).toHaveLength(1);
  });

  it('удар через две засечки: два разных приёма с паузой', () => {
    fight('monkey');
    hitToNotch(2);
    wait(warningMs + restMs);
    expect([tricks().length, boss.trick]).toEqual([1, null]);
    wait(warningMs + 2 * STEP);
    expect(new Set(tricks())).toEqual(new Set(['slipper', 'bongo']));
  });

  it.each(BOSS_ORDER)('%s: приёмов за бой ровно столько, сколько засечек', key => {
    settings.bossLevel = 'nightmare';
    fight(key);
    let count = 0;
    const seen: unknown[] = [];
    for (let n = 1; n <= notchShares().length; n++) {
      hitToNotch(n);
      for (let t = 0; t < 40000; t += STEP) {
        wait(STEP);
        const now = boss.swap?.piece ?? boss.trick ?? boss.summon; // у Короля после половины призраки
        if (now && !boss.swap?.isDone && !seen.includes(now)) {
          seen.push(now);
          count++;
        }
        game.pieces++; // «Банан» скользит, пока не выйдут две фигуры
        if (boss.slippery) boss.slippery = 0;
      }
    }
    expect([count, boss.tricksDue]).toEqual([8, 0]);
  });

  it('то, что ещё действует, второй раз не вешает', () => {
    fight('octopus');
    boss.curses.ink = 60000;
    hitToNotch(3);
    wait(12000);
    expect(tricks()[0]).toBe('lamp');
    expect(tricks()).not.toContain('ink');
  });

  it('действует всё сразу: ждёт, приём не пропадает', () => {
    fight('octopus');
    Object.assign(boss.curses, { ink: 5000, lamp: 5000 });
    hitToNotch(1);
    wait(4000);
    expect([boss.trick, boss.tricksDue]).toEqual([null, 1]);
    wait(1500);
    expect(boss.trick).not.toBe(null);
  });

  it('победа и новый бой сбрасывают очередь', () => {
    fight('monkey');
    hitToNotch(4);
    wait(STEP);
    defeatBoss();
    expect([boss.trick, boss.tricksDue, boss.notchesPassed]).toEqual([null, 0, 0]);
    fight('golem');
    wait(20000);
    expect(tricks()).toEqual([]);
  });

  it('«Сговор»: чужой приём, но не подмена и не свой', () => {
    for (let n = 0; n < 60; n++)
      for (const key of BOSS_ORDER) {
        const kind = stolenTrick(key);
        expect(kind).not.toBe('swap');
        expect(BOSSES[key].tricks).not.toContain(kind);
      }
  });
});

describe('Гад подменяет фигуру', () => {
  // засечка, на которой сработает именно подмена
  const startSwap = () => {
    boss.lastTrick = 'ball';
    hitToNotch(1);
    wait(STEP);
  };
  beforeEach(() => {
    expect(boss.key).toBe('clown'); // первый в БОСС РАШ всегда Гад
    setQueue(O, S, T, I, J);
  });

  it('метит палку, через 5 секунд на её месте зигзаг', () => {
    startSwap();
    expect(boss.swap).toMatchObject({ piece: game.queue[3], isDone: false });
    wait(PIECE_SWAP.warningMs - STEP);
    expect(shapes()).toEqual([O, S, T, I, J]);
    wait(STEP);
    expect([S, Z]).toContain(shapes()[3]);
    expect(shapes().filter((_, place) => place !== 3)).toEqual([O, S, T, J]);
    wait(PIECE_SWAP.flashMs);
    expect(boss.swap).toBe(null);
  });

  it('портить нечего: берёт мяч, а ближайшую фигуру не трогает', () => {
    setQueue(I, S, Z, S, I);
    startSwap();
    expect([boss.swap, boss.trick?.kind]).toEqual([null, 'ball']);
    expect(shapes()).toEqual([I, S, Z, S, I]);
  });

  it('очередь закрыта пчёлами: берёт мяч', () => {
    boss.curses.hive = 8000;
    startSwap();
    expect([boss.swap, boss.trick?.kind]).toEqual([null, 'ball']);
  });

  it('радужная клетка остаётся на новой фигуре', () => {
    game.queue[3] = createPiece(I, 2);
    startSwap();
    wait(PIECE_SWAP.warningMs);
    expect(game.queue[3].mark).toBe(2);
    expect(game.queue[3].m.flat()).toContain(2);
  });

  it('фигура вышла на поле раньше: спасена', () => {
    startSwap();
    const { piece } = boss.swap!;
    for (let n = 0; n < 4; n++) spawnPiece();
    expect(game.piece).toBe(piece);
    wait(PIECE_SWAP.warningMs);
    expect([boss.swap, game.piece.t]).toEqual([null, I]);
  });

  it('босс побеждён: метка исчезает', () => {
    startSwap();
    defeatBoss();
    expect(boss.swap).toBe(null);
  });
});

describe('предметы редко', () => {
  // сколько бросков за это время; поле не трогаем
  function countThrows(ms: number) {
    let count = 0;
    for (let t = 0; t < ms; t += STEP) {
      boss.junkLeft = 60000;
      tickBoss(STEP);
      count += boss.items.length;
      boss.items = [];
    }
    return count;
  }

  it('первый через 12 секунд, потом по одному раз в 30 секунд, даже в ярости', () => {
    fight('king');
    expect(countThrows(BOSS_THROW.firstPauseMs - STEP)).toBe(0);
    expect(countThrows(STEP)).toBe(1);
    boss.rageLeft = 400000;
    const count = countThrows(300000);
    expect(count).toBeGreaterThanOrEqual(8);
    expect(count).toBeLessThanOrEqual(12);
  });

  it('чем выше сложность, тем чаще', () => {
    expect(DIFFICULTY_KEYS.map(key => DIFFICULTIES[key].boss.throwMs)).toEqual([36000, 30000, 25000, 20000]);
  });

  it('в ярости быстрее лезет мусор, а с затягиванием не складывается', () => {
    fight('tree');
    boss.rageLeft = 60000;
    expect(isEnraged()).toBe(true);
    const spent = (pieceMs: number) => {
      Object.assign(boss, { junkLeft: 60000, pieceMs, pieceSeen: game.pieces });
      tickBoss(1000);
      return 60000 - boss.junkLeft;
    };
    expect(spent(0)).toBe(1000 * BOSS_RAGE.junkSpeed);
    expect(spent(BOSS_JUNK.stallMs)).toBe(1000 * BOSS_JUNK.faster);
  });
});

describe('причмочки и достижения под редкие предметы', () => {
  const bounce = () => {
    throwItem();
    const item = boss.items[0];
    bounceItem(item, 0, true);
    moveItem(item, BOSS_THROW.returnMs);
  };

  it('«Тяжёлая рука»: каждый уровень прибавляет урон отбивания целиком', () => {
    startMatch('rogue');
    enterBoss('golem', vi.fn());
    run.cards.echo = 2;
    const before = boss.hp;
    bounce();
    expect(before - boss.hp).toBe(BOSS_DAMAGE.deflect * 3);
  });

  it('«Щупальце»: само отлетает каждый второй предмет', () => {
    startMatch('rogue');
    enterBoss('golem', vi.fn());
    run.relics = ['tentacle'];
    const caught = [1, 2, 3, 4].map(() => {
      boss.items = [];
      throwItem();
      return boss.items[0].caught;
    });
    expect(caught).toEqual([false, true, false, true]);
  });

  it('«Сухим из воды»: мешает упавший предмет, а не чернила', () => {
    const win = (isMissed: boolean) => {
      progress.done = {};
      fight('octopus');
      hitToNotch(2);
      wait(20000);
      if (isMissed) {
        throwItem();
        const item = boss.items[0];
        Object.assign(item, { phase: 'fall', y: 30 });
        moveItem(item, 1);
      }
      defeatBoss();
      return !!progress.done.dry;
    };
    expect([win(false), win(true)]).toEqual([true, false]);
  });

  it('«Теннисист» копит за все бои и не стирает счёт «Раскопок»', () => {
    Object.assign(progress, { done: {}, count: {} });
    achieve('digger');
    for (let n = 0; n < ACHIEVEMENT_GOALS.deflects - 1; n++) {
      if (n % 3 === 0) enterBoss('tree', vi.fn());
      achieve('parry');
    }
    const saved = vi.mocked(storage.save).mock.calls.filter(([key]) => key === 'achievement-count');
    expect(JSON.parse(saved.pop()![1])).toEqual({ digger: 1, parry: ACHIEVEMENT_GOALS.deflects - 1 });
    achieve('parry');
    expect(progress.done.parry).toBe(true);
  });
});
