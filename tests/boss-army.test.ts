// Вторая фаза Короля: призраки павших боссов приходят со своими правилами и уходят без следа.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SUMMON, TENTACLE, THEFT } from '../src/domain/config/modes/boss-phases';
import type { BossKey } from '../src/domain/types';
import { keys } from '../src/domain/common/utils';
import { BOSSES } from '../src/domain/content/bosses';
import { boss, game, progress, run, settings, tools } from '../src/domain/state/state';
import { ghosts, inPhase, isShorted } from '../src/domain/rules/boss';
import { holdPiece, spawnPiece } from '../src/domain/engine/lock';
import { resolve } from '../src/domain/engine/resolve';
import { damageBoss, defeatBoss, enterBoss, tickBoss } from '../src/domain/mechanics/bosses/boss';
import { field, O, putPiece, setField, startMatch } from './helpers';

const STEP = 50;
const SUMMONABLE = keys(BOSSES).filter(k => k !== 'king' && BOSSES[k].phase);

function wait(ms: number, each?: () => void) {
  for (let t = 0; t < ms; t += STEP) {
    boss.junkLeft = 60000;
    tickBoss(STEP);
    each?.();
  }
}
// бой с Королём на половине здоровья; в забеге побеждены эти боссы
function kingFight(fallen?: BossKey[]) {
  if (fallen) {
    startMatch('rogue');
    Object.assign(run, { phase: 'boss', floor: 6, trophies: fallen });
  }
  enterBoss('king', vi.fn());
  boss.notchesPassed = 99; // засечки считаем вручную, через tricksDue
  boss.hp = Math.floor(boss.maxHp / 2);
  wait(STEP);
  putPiece(O, 4, 0);
}
// пришёл именно этот призрак
function summon(key: BossKey) {
  kingFight([key]);
  wait(SUMMON.firstPauseMs + STEP);
  expect(boss.summon!.key).toBe(key);
}
const stage = () => boss.summon?.stage;
const marks = () => game.queue.map(p => !!p.isStone || !!p.isBoxed);

beforeEach(() => {
  settings.bossLevel = 'normal';
  settings.questions.boss.isOn = false;
  startMatch('boss');
  Object.assign(run, { trophies: [] });
  progress.phases = [];
});

describe('кого зовёт Король', () => {
  it('в битве любого, у кого есть вторая фаза, и первого сразу после заставки', () => {
    kingFight();
    expect(ghosts().sort()).toEqual([...SUMMONABLE].sort());
    expect(boss.summon).toBeNull();
    wait(SUMMON.firstPauseMs + STEP);
    expect(SUMMONABLE).toContain(boss.summon!.key);
  });

  it('в забеге только побеждённых', () => {
    kingFight(['golem', 'robot']);
    expect(ghosts().sort()).toEqual(['golem', 'robot']);
  });

  it('никого не победил: призраков нет, на засечках обычные приёмы', () => {
    kingFight([]);
    wait(SUMMON.firstPauseMs + STEP);
    expect(boss.summon).toBeNull();
    expect(['lock', 'fire']).toContain(boss.lastTrick);
  });

  it('до второй фазы и у других боссов призраков нет', () => {
    enterBoss('king', vi.fn());
    expect(ghosts()).toEqual([]);
    enterBoss('octopus', vi.fn());
    boss.hp = 1;
    wait(3000);
    expect([ghosts(), boss.summon]).toEqual([[], null]);
  });

  it('один за раз и по кругу: пока все не придут, никто не повторится', () => {
    kingFight();
    Object.assign(game, { held: { t: 2, mark: null } }); // Бабиздюле нужно что красть
    boss.tricksDue = SUMMONABLE.length + 1;
    let most = 0;
    wait(SUMMONABLE.length * 35000, () => {
      if (game.piece.t !== O) putPiece(O, 4, 0);
      most = Math.max(most, SUMMONABLE.filter(inPhase).length);
    });
    expect(most).toBe(1);
    expect(boss.summoned.slice(0, SUMMONABLE.length).sort()).toEqual([...SUMMONABLE].sort());
    const last = boss.summoned.slice(-2);
    expect(last[0]).not.toBe(last[1]);
  });

  it('засечки во второй фазе идут на призраков, а не на приёмы', () => {
    kingFight(['robot']);
    boss.tricksDue = 2;
    boss.lastTrick = null;
    wait(60000);
    expect([boss.summoned, boss.lastTrick, boss.tricksDue]).toEqual([['robot', 'robot'], null, 0]);
  });
});

describe('правило призрака работает и уходит без следа', () => {
  // отсчёт идёт, срок выходит, призрак тает
  function sitOut() {
    expect(stage()).toBe('active');
    wait(SUMMON.durationMs + STEP);
    expect(stage()).toBe('fade');
    wait(SUMMON.fadeMs + STEP);
    expect(boss.summon).toBeNull();
  }

  it('Гад: ближайшие фигуры в коробках, отсчёт с выхода первой', () => {
    summon('clown');
    expect(marks()).toEqual([false, true, false, false, false]);
    wait(3000);
    expect(stage()).toBe('wait');
    spawnPiece();
    spawnPiece();
    expect(game.piece.isBoxed).toBe(true);
    wait(STEP);
    expect(marks().filter(Boolean)).toHaveLength(0);
    spawnPiece();
    expect(marks()[SUMMON.markPlace]).toBe(true);
    sitOut();
    expect([marks().some(Boolean), !!game.piece.isBoxed]).toEqual([false, false]);
    spawnPiece();
    expect(marks().some(Boolean)).toBe(false);
  });

  it('Гранит: каменная вторая в «Дальше», потом новых камней нет', () => {
    summon('golem');
    expect(marks()).toEqual([false, true, false, false, false]);
    spawnPiece();
    spawnPiece();
    wait(STEP);
    expect(game.piece.isStone).toBe(true);
    sitOut();
    expect([marks().some(Boolean), !!game.piece.isStone]).toEqual([false, false]);
  });

  it('Баобабыч: корень растёт быстрее, а в конце столбец опускается', () => {
    setField('#.........', '#.........');
    summon('tree');
    setField('#.........', '#.........');
    wait(3000);
    expect(stage()).toBe('active');
    wait(SUMMON.rootGrowMs * 2);
    expect(field().filter(r => r[0] === 'root').length).toBeGreaterThanOrEqual(3);
    wait(SUMMON.durationMs);
    expect(field().flat()).not.toContain('root');
    expect(field().filter(r => r[0])).toHaveLength(2);
    expect(boss.root).toBeNull();
  });

  it('Спрут: столбец занят весь срок и свободен после', () => {
    summon('octopus');
    wait(TENTACLE.warningMs + STEP);
    expect(boss.grab!.stage).toBe('hold');
    wait(TENTACLE.holdMs + 2000);
    expect(boss.grab!.stage).toBe('hold');
    wait(SUMMON.durationMs - TENTACLE.holdMs);
    expect([boss.grab, stage() ?? null]).toEqual([null, null]);
  });

  it('Вольт: отключённое заработает вместе с уходом призрака', () => {
    summon('robot');
    tools.stock = { S: 9, I: 9, Y: 9 };
    wait(SUMMON.durationMs - 3000);
    holdPiece();
    expect(isShorted('hold')).toBe(true);
    wait(4000);
    expect(isShorted('hold')).toBe(false);
    game.canHold = true;
    holdPiece();
    expect(isShorted('hold')).toBe(false);
  });
});

describe('призрака можно прогнать раньше', () => {
  it('щупальце отпускает за урон', () => {
    summon('octopus');
    wait(TENTACLE.warningMs + STEP);
    damageBoss(TENTACLE.releaseDamage);
    wait(STEP);
    expect(stage()).toBe('fade');
  });

  it('корень сохнет от собранного ряда', () => {
    summon('tree');
    wait(3000);
    game.grid[19] = game.grid[19].map(c => c ?? 'junk');
    resolve();
    wait(STEP);
    expect(stage()).toBe('fade');
  });
});

it('правило не смогло начаться: ждёт недолго и всё равно уходит', () => {
  summon('golem'); // новые фигуры не выходят
  wait(SUMMON.maxWaitMs);
  expect(stage()).toBe('active');
  wait(SUMMON.durationMs + SUMMON.fadeMs);
  expect(boss.summon).toBeNull();
});

it('победа над Королём убирает призрака и его следы', () => {
  summon('octopus');
  wait(TENTACLE.warningMs + STEP);
  defeatBoss();
  expect([boss.summon, boss.grab, boss.summoned]).toEqual([null, null, []]);
});

describe('Бабиздюля среди призраков', () => {
  const stolen = { t: 2, mark: null };
  it('без фигуры в Hold её не зовут, а с фигурой крадёт и отдаёт в конце срока', () => {
    kingFight(['monkey']);
    game.held = null;
    wait(SUMMON.firstPauseMs + 1000);
    expect(boss.summon).toBeNull();
    Object.assign(game, { held: { ...stolen } });
    wait(2 * STEP);
    expect(boss.summon!.key).toBe('monkey');
    wait(THEFT.warningMs + 2 * STEP);
    expect([boss.theft!.stage, game.held, stage()]).toEqual(['away', null, 'active']);
    wait(SUMMON.durationMs + STEP);
    expect(game.held).toMatchObject(stolen);
    expect([boss.theft, stage()]).toEqual([null, 'fade']);
  });

  it('успел забрать фигуру до кражи: призрак уходит ни с чем', () => {
    kingFight(['monkey']);
    Object.assign(game, { held: { ...stolen } });
    wait(SUMMON.firstPauseMs + STEP);
    game.held = null;
    wait(THEFT.warningMs + 2 * STEP);
    expect(stage()).toBe('fade');
  });
});
