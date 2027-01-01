// Общие причмочки: урон по боссу, Hold, вторая фаза и потерянное сердце.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stage } from '../src/domain/ports/ports';
import { boss, climb, game, run, tools } from '../src/domain/state/state';
import { damageBoss, tickBoss } from '../src/domain/mechanics/bosses/boss';
import { performAction } from '../src/domain/mechanics/match/actions';
import { stockTotal } from '../src/domain/mechanics/tools/stock';
import { startRunBoss } from '../src/domain/mechanics/run/run-boss';
import { spendLife } from '../src/domain/mechanics/run/run-end';
import { tickRun } from '../src/domain/mechanics/run/run';
import { setField, startMatch } from './helpers';

const HP = 1000;

function fight() {
  startRunBoss();
  Object.assign(boss, { hp: HP, maxHp: HP });
  vi.mocked(stage.play).mockImplementation((_cue, next?: () => void) => next?.());
}
// сколько снимет удар в 10 очков
function hit() {
  const before = boss.hp;
  damageBoss(10);
  return before - boss.hp;
}
// фигура легла и никого не ударила
function quietPiece() {
  setField();
  performAction('drop');
}

beforeEach(() => {
  Object.assign(climb, { step: 1, levels: {} });
  startMatch('rogue');
  vi.mocked(stage.play).mockReset();
});

describe('урон боссу', () => {
  it('«С ноги»: сильнее только первый удар, в новом бою снова', () => {
    run.cards = { kick: 2 };
    fight();
    expect([hit(), hit()]).toEqual([30, 10]);
    fight();
    expect(hit()).toBe(30);
  });

  it('«Добивание»: только когда здоровья меньше 30%', () => {
    run.cards = { finish: 2 };
    fight();
    boss.hp = 300;
    expect([hit(), hit()]).toEqual([10, 14]);
  });

  it('«Злопамятность»: копится за фигуры без урона, тратится ударом, не больше 50%', () => {
    run.cards = { grudge: 2 };
    quietPiece(); // до боя не считается
    fight();
    quietPiece();
    quietPiece();
    quietPiece();
    expect([hit(), hit()]).toEqual([12, 10]); // +24%
    quietPiece(); // эту фигуру ударом уже отметили
    expect(hit()).toBe(10);
    for (let n = 0; n < 12; n++) quietPiece();
    expect(hit()).toBe(15);
  });

  it('прибавки складываются', () => {
    run.cards = { kick: 1, finish: 1 };
    fight();
    boss.hp = 200;
    expect(hit()).toBe(22);
  });
});

it('«Перекус»: ресурсы за вторую фазу, один раз за бой', () => {
  run.cards = { snack: 2 };
  fight();
  tools.change = 0;
  const before = stockTotal();
  tickBoss(16);
  expect(stockTotal()).toBe(before);
  boss.hp = HP / 4;
  tickBoss(16);
  tickBoss(16);
  expect(stockTotal()).toBe(before + 3);
});

describe('«Вторая рука»', () => {
  // какие фигуры в руках после каждого нажатия Hold
  const swaps = (times: number) =>
    Array.from({ length: times }, () => {
      performAction('hold');
      return game.piece.t;
    });

  it('без неё обмен один, с ней два, и с пустым Hold тоже', () => {
    game.held = { t: (game.piece.t + 1) % 7, mark: -1, el: null };
    const [mine, other] = [game.piece.t, game.held.t];
    expect(swaps(3)).toEqual([other, other, other]);
    performAction('drop');
    run.relics = ['secondHand'];
    game.held = null;
    const [first, second] = [game.piece.t, game.queue[0].t];
    expect(swaps(3)).toEqual([second, first, first]);
    performAction('drop');
    expect(game.canHold).toBe(true);
    expect(mine).not.toBe(other);
  });
});

it('«Отдышаться»: пять секунд после потерянного сердца', () => {
  run.lives = 3;
  spendLife();
  expect(run.calmLeft).toBe(0);
  run.cards = { breather: 1 };
  spendLife();
  expect(run.calmLeft).toBe(5000);
  tickRun(4999);
  expect(run.calmLeft).toBe(1);
  tickRun(50);
  expect(run.calmLeft).toBe(0);
});
