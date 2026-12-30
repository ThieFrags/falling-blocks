// Вторая фаза боссов: щупальце Спрута, окаменение Гранита, замыкание Вольта.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PETRIFY, SHORT_CIRCUIT, TENTACLE } from '../src/domain/config/modes/boss-phases';
import { NEXT_PIECES } from '../src/domain/config/shared/board-size';
import { COLORS } from '../src/domain/config/shared/piece-shapes';
import type { BossKey, Cell } from '../src/domain/types';
import { stage, storage } from '../src/domain/ports/ports';
import { boss, game, progress, settings, tools } from '../src/domain/state/state';
import { isShorted } from '../src/domain/rules/boss';
import { canWrap } from '../src/domain/engine/board';
import { holdPiece, lockPiece, spawnPiece } from '../src/domain/engine/lock';
import { movePiece } from '../src/domain/engine/movement';
import { collides } from '../src/domain/engine/pieces';
import { resolve } from '../src/domain/engine/resolve';
import { damageBoss, defeatBoss, enterBoss, healBoss, tickBoss } from '../src/domain/mechanics/bosses/boss';
import { applyTool } from '../src/domain/mechanics/tools/tools';
import { field, O, putPiece, setField, startMatch } from './helpers';

const STEP = 50;
const { firstPauseMs, warningMs, holdMs, restMs, leaveMs } = TENTACLE;

// только фаза: без мусора и приёмов
function wait(ms: number) {
  for (let t = 0; t < ms; t += STEP) {
    Object.assign(boss, { junkLeft: 60000, tricksDue: 0 });
    tickBoss(STEP);
  }
}
function secondPhase(key: BossKey) {
  enterBoss(key, vi.fn());
  boss.hp = Math.floor(boss.maxHp / 2);
  wait(STEP);
}
const phaseCues = () =>
  vi
    .mocked(stage.play)
    .mock.calls.map(([cue]) => cue)
    .filter(cue => cue.kind === 'bossPhase');

beforeEach(() => {
  settings.bossLevel = 'normal';
  settings.questions.boss.isOn = false;
  startMatch('boss');
  progress.phases = [];
});

describe('начало второй фазы', () => {
  it('на половине здоровья, один раз, и лечение её не отменяет', () => {
    enterBoss('octopus', vi.fn());
    boss.hp = Math.floor(boss.maxHp / 2) + 1;
    wait(1000);
    expect(boss.isSecondPhase).toBe(false);
    damageBoss(1);
    wait(STEP);
    expect(boss.isSecondPhase).toBe(true);
    healBoss(boss.maxHp);
    wait(1000);
    expect([boss.isSecondPhase, phaseCues().length]).toEqual([true, 1]);
  });

  it('объяснение только при первой встрече, и это запоминается', () => {
    secondPhase('octopus');
    secondPhase('octopus');
    secondPhase('golem');
    expect(phaseCues()).toEqual([
      { kind: 'bossPhase', boss: 'octopus', isNew: true },
      { kind: 'bossPhase', boss: 'octopus', isNew: false },
      { kind: 'bossPhase', boss: 'golem', isNew: true },
    ]);
    expect(storage.save).toHaveBeenLastCalledWith('boss-phases', '["octopus","golem"]');
  });

  it('предметов больше нет: летящий исчезает, новые не кидает', () => {
    enterBoss('octopus', vi.fn());
    boss.timer = 1;
    wait(STEP);
    expect(boss.items).toHaveLength(1);
    boss.hp = 100;
    wait(STEP);
    expect(boss.items).toEqual([]);
    wait(60000);
    expect(boss.items).toEqual([]);
  });

  it('у остальных боссов второй фазы пока нет', () => {
    secondPhase('tree');
    expect([boss.isSecondPhase, phaseCues()]).toEqual([false, []]);
  });
});

describe('Спрут: щупальце', () => {
  beforeEach(() => {
    secondPhase('octopus');
    putPiece(O, 4, 0);
  });
  const grabAll = () => wait(firstPauseMs + warningMs);

  it('предупреждает, держит столбец 10 секунд и отпускает', () => {
    wait(firstPauseMs);
    const { col } = boss.grab!;
    expect(TENTACLE.columns).toContain(col);
    expect([boss.grab!.stage, collides([[1]], col, 5)]).toEqual(['warn', false]);
    wait(warningMs);
    expect([boss.grab!.stage, collides([[1]], col, 5)]).toEqual(['hold', true]);
    wait(holdMs);
    expect([boss.grab!.stage, collides([[1]], col, 5)]).toEqual(['leave', false]);
    wait(leaveMs);
    expect(boss.grab).toBe(null);
  });

  it('целится в самый низкий столбец у стены, но не в один и тот же подряд', () => {
    setField('.#########', '.#########', '##########'.replace(/#$/, '.'));
    wait(firstPauseMs);
    expect(boss.grab!.col).toBe(0);
    wait(warningMs + holdMs + leaveMs + restMs);
    expect(boss.grab!.col).not.toBe(0);
  });

  it('фигура не проходит в занятый столбец', () => {
    setField('.#########');
    grabAll();
    expect(boss.grab!.col).toBe(0);
    for (let n = 0; n < 10; n++) movePiece(-1);
    const left = Math.min(...game.piece.m.flatMap(r => r.map((v, i) => (v ? game.piece.x + i : 9))));
    expect(left).toBe(1);
  });

  it('фигуру не давит: ждёт, пока она уйдёт из столбца', () => {
    setField('.#########');
    putPiece(0, -1, 5); // палка лежит через столбцы у левой стены
    game.piece.x = 0;
    wait(firstPauseMs + warningMs + 2000);
    expect(boss.grab!.stage).toBe('warn');
    putPiece(O, 4, 0);
    wait(STEP);
    expect(boss.grab!.stage).toBe('hold');
  });

  it('20 урона: отпускает раньше; урон до захвата не в счёт', () => {
    wait(firstPauseMs);
    damageBoss(19);
    wait(warningMs);
    damageBoss(TENTACLE.releaseDamage - 1);
    expect(boss.grab!.stage).toBe('hold');
    damageBoss(1);
    expect(boss.grab!.stage).toBe('leave');
  });

  it('новая фигура всегда выходит, а победа убирает щупальце', () => {
    grabAll();
    for (let n = 0; n < 14; n++) {
      spawnPiece();
      expect(collides(game.piece.m, game.piece.x, game.piece.y)).toBe(false);
    }
    defeatBoss();
    expect([boss.grab, boss.isSecondPhase]).toEqual([null, false]);
  });
});

describe('Гранит: окаменение', () => {
  beforeEach(() => secondPhase('golem'));
  const stones = () => game.queue.map(p => !!p.isStone);

  it('каменную видно в «Дальше», выходит каждая пятая', () => {
    expect(PETRIFY.every).toBeLessThanOrEqual(NEXT_PIECES + 1);
    expect(stones().filter(Boolean)).toHaveLength(1);
    const order: boolean[] = [];
    for (let n = 0; n < 15; n++) {
      spawnPiece();
      order.push(!!game.piece.isStone);
    }
    const at = order.flatMap((isStone, i) => (isStone ? [i] : []));
    expect(at).toEqual([3, 8, 13]);
  });

  it('ложится камнем и уходит только со второго ряда', () => {
    setField('####..####');
    putPiece(O, 4, 17, { isStone: true });
    const color = game.piece.c;
    while (!collides(game.piece.m, game.piece.x, game.piece.y + 1)) game.piece.y++;
    lockPiece();
    // верхняя половина квадрата осталась камнем, нижняя освободилась и стала обычной
    const colored = field()
      .flat()
      .filter((c): c is string => !!c);
    expect(colored.sort()).toEqual([color, color, 'pt' + color, 'pt' + color].sort());
  });

  it('камень не идёт в цветной взрыв и второй раз не каменеет', () => {
    const stone: Cell = 'pt' + COLORS[0];
    expect(canWrap(stone)).toBe(false);
    game.grid[19] = [...Array<Cell>(9).fill(stone), null];
    resolve();
    expect(game.grid[19].filter(c => c === stone)).toHaveLength(9);
  });

  it('после победы камней в очереди и в Hold не остаётся', () => {
    game.held = { t: O, mark: -1, el: null, isStone: true };
    defeatBoss();
    expect([stones().some(Boolean), game.held.isStone]).toEqual([false, false]);
  });

  it('Hold камень не снимает', () => {
    game.piece.isStone = true;
    holdPiece();
    expect(game.held!.isStone).toBe(true);
    game.canHold = true;
    holdPiece();
    expect(game.piece.isStone).toBe(true);
  });
});

describe('Вольт: короткое замыкание', () => {
  beforeEach(() => {
    secondPhase('robot');
    tools.stock = { S: 9, I: 9, Y: 9 };
  });

  it('Hold отключается на 15 секунд', () => {
    holdPiece();
    const { held } = game;
    expect(isShorted('hold')).toBe(true);
    spawnPiece();
    holdPiece();
    expect(game.held).toBe(held);
    wait(SHORT_CIRCUIT.offMs);
    expect(isShorted('hold')).toBe(false);
    holdPiece();
    expect(game.held).not.toBe(held);
  });

  it('инструмент отключает только сам себя', () => {
    setField('.#########');
    applyTool('tnt');
    expect(game.piece.tnt).toBe(true);
    expect([isShorted('tnt'), isShorted('pick'), isShorted('hold')]).toEqual([true, false, false]);
    lockPiece();
    applyTool('tnt');
    expect(game.piece.tnt).toBeFalsy();
  });

  it('в первой фазе и у других боссов ничего не отключается', () => {
    enterBoss('robot', vi.fn());
    holdPiece();
    expect(boss.shorted).toEqual({});
  });
});
