import { describe, expect, it } from 'vitest';
import { COLORS, PIECE } from '../src/domain/config/shared/piece-shapes';
import { EATER, EATER_LEFTOVERS } from '../src/domain/config/modes/legend-eater';
import { BOSS_DAMAGE } from '../src/domain/config/modes/boss-fight';
import { random, randomInt, seededRandom, setRandomSource } from '../src/domain/common/random';
import { drainEvents } from '../src/domain/arena/battle';
import { blockAt, cellAt, fillField, isBody } from '../src/domain/arena/field';
import { type ArenaAction, act, createBattle, jumpToPhase, tickBattle } from '../src/domain/arena/legend';
import { standBody } from '../src/domain/arena/mechanics/body-in-field';
import { canReach, restingPlaces } from '../src/domain/arena/mechanics/piece-reach';
import { launch } from '../src/domain/arena/flight';
import { stackQueue } from '../src/domain/arena/piece-queue';
import { placeOrder } from '../src/domain/mechanics/legends/eater/eater-turn';
import { isCaught } from '../src/domain/arena/mechanics/side-trap';
import { eater } from '../src/domain/mechanics/legends/eater/eater';
import {
  type EaterBattle,
  LAST_PHASE,
  foresee,
  isReadyToSnag,
  openMouth,
} from '../src/domain/mechanics/legends/eater/eater-state';
import { drawnField, settle, startBattle } from './arena-helpers';

function openScene(id: string) {
  setRandomSource(seededRandom(5));
  const scene = eater.scenes.find(s => s.id === id)!,
    battle = createBattle(eater);
  if (scene.phase) jumpToPhase(eater, battle, scene.phase);
  battle.steps = [];
  scene.set(battle);
  settle(eater, battle);
  drainEvents(battle);
  return battle;
}
function press(battle: EaterBattle, ...actions: ArenaAction[]) {
  for (const action of actions) act(eater, battle, action);
  settle(eater, battle);
  return drainEvents(battle);
}
const kinds = (events: { kind: string }[]) => events.map(e => e.kind);
const blocks = (battle: EaterBattle) => battle.field.blocks.flat().filter(Boolean).length;
const lost = (battle: EaterBattle) => battle.maxHp - battle.hp;

describe('начало боя', () => {
  it('сидит в стакане, пасть вверх, просит то, что придёт за срок', () => {
    for (let seed = 1; seed < 12; seed++) {
      const battle = startBattle(eater, { seed });
      expect(battle.field.body.size).toBe(9);
      expect(battle.side).toBe('up');
      // первая из «Дальше» уже вышла на поле, её он не просит
      const coming = battle.queue.next.slice(0, EATER.order.moves - 1).map(p => p.t);
      expect(coming).toContain(battle.order!.t);
      expect(battle.spits).toHaveLength(EATER.bite.cells);
    }
  });
});

describe('кормление', () => {
  it('верная фигура исчезает целиком и бьёт, ход пропущен: прыжок на ход позже', () => {
    const battle = openScene('side'),
      before = blocks(battle);
    act(eater, battle, 'right');
    expect(foresee(battle)).toBe('right');
    const events = press(battle, 'drop');
    expect(kinds(events)).toEqual(['slammed', 'locked', 'swallowed', 'shed', 'damaged', 'spawned']);
    expect(blocks(battle)).toBe(before);
    expect(lost(battle)).toBe(EATER.damage.feed);
    expect(battle.field.body.size).toBe(9);
    expect([battle.order, battle.rest]).toEqual([null, { left: EATER.rest.moves + EATER.rest.fedBonus }]);
    expect(battle.nextSpot).not.toBeNull();
  });

  it('чужая без урона даёт почку, через ход она твердеет', () => {
    const battle = openScene('wrong');
    expect(foresee(battle)).toBe('wrong');
    press(battle, 'drop');
    expect([lost(battle), battle.order!.left, battle.field.body.size]).toEqual([0, EATER.order.moves - 1, 9]);
    expect(battle.bud).not.toBeNull();
    battle.bud = [-1, 0]; // слева, куда квадрат не упадёт
    const events = press(battle, 'right', 'right', 'right', 'right', 'drop');
    expect(kinds(events)).toContain('grew');
    expect(battle.field.body.size).toBe(10);
  });

  it('почка лопается, если её место заняли', () => {
    const battle = openScene('wrong');
    press(battle, 'drop');
    battle.bud = [-1, 0];
    press(battle, 'left', 'left', 'left', 'drop');
    expect(battle.field.body.size).toBe(9);
    expect(battle.bud).toBeNull();
  });

  it('больше предела не растёт: чужая фигура срывает заказ', () => {
    const battle = openScene('wrong');
    battle.body.growths = [
      [-1, 0],
      [-1, 2],
      [3, 0],
    ];
    standBody(battle.field, battle.body);
    expect(kinds(press(battle, 'drop'))).toContain('bitten');
    expect(battle.order).toBeNull();
    expect(battle.body.growths).toHaveLength(EATER.maxGrowths);
  });

  it('с наростами по бокам ряду остаётся минимум половина стакана', () => {
    const { field, body } = EATER;
    expect(field.width - body.width - 2).toBeGreaterThanOrEqual(field.width / 2);
  });
});

describe('колодец под палку', () => {
  it('четыре ряда бьют сильнее, но заказ остаётся, а кормление даёт передышку', () => {
    const rows = openScene('well');
    press(rows, 'cw', 'right', 'right', 'right', 'right', 'right', 'drop');
    expect(lost(rows)).toBe(BOSS_DAMAGE.rows[4]);
    expect(rows.order!.left).toBe(1);

    const fed = openScene('well'),
      before = blocks(fed);
    press(fed, 'drop');
    expect(lost(fed)).toBe(EATER.damage.feed);
    expect(blocks(fed)).toBe(before);
    expect(fed.rest!.left).toBe(EATER.rest.moves + EATER.rest.fedBonus);
    expect(EATER.damage.feed).toBeLessThan(BOSS_DAMAGE.rows[4]);
  });
});

describe('пропущенный заказ', () => {
  it('откусывает ближайшие блоки и роняет столько же мусора в отмеченные столбцы', () => {
    const battle = openScene('missed'),
      columns = battle.spits.map(d => d.x),
      before = blocks(battle);
    const events = press(battle, 'right', 'right', 'right', 'right', 'drop');
    const bitten = events.find(e => e.kind === 'bitten')!;
    expect(bitten.blocks).toHaveLength(EATER.bite.cells);
    const spat = events.find(e => e.kind === 'spat')!;
    expect(spat.blocks.map(b => b.x)).toEqual(columns);
    for (const { x, y } of spat.blocks) expect(blockAt(battle.field, x, y)!.look).toBe('junk');
    expect(blocks(battle)).toBe(before + 4);
    expect(battle.rest).toEqual({ left: EATER.rest.moves });
  });

  it('рядом нет блоков: плевать нечем', () => {
    const battle = openScene('missed');
    fillField(battle.field, Array(20).fill('..........'), {});
    battle.body.x = 0;
    standBody(battle.field, battle.body);
    battle.flyer!.y = 0;
    const events = press(battle, 'right', 'right', 'right', 'right', 'drop');
    expect(events.find(e => e.kind === 'spat')!.blocks).toEqual([]);
    expect(blocks(battle)).toBe(4);
  });
});

describe('ловушка', () => {
  it('последняя метка закрыта: критический удар и прыжок в объявленное место', () => {
    const battle = openScene('trap'),
      { nextSpot } = battle;
    const events = press(battle, 'right', 'drop');
    expect(kinds(events).slice(2, 6)).toEqual(['trapped', 'damaged', 'freed', 'jumped']);
    expect(lost(battle)).toBe(EATER.damage.trap);
    expect([battle.body.x, battle.body.y]).toEqual(nextSpot);
  });

  it('засчитана, даже если этой же фигурой собран ряд', () => {
    const battle = openScene('trap');
    for (const x of [0, 7, 8, 9]) battle.field.blocks[18][x] = { look: 'junk', piece: -1 };
    const events = press(battle, 'right', 'drop');
    expect(kinds(events).filter(k => ['trapped', 'cleared', 'jumped'].includes(k))).toEqual([
      'trapped',
      'cleared',
      'jumped',
    ]);
    expect(lost(battle)).toBe(EATER.damage.trap + BOSS_DAMAGE.rows[1]);
  });

  it('прыгать некуда: крыша разбита, и та же ловушка дважды не считается', () => {
    const battle = openScene('trap');
    fillField(battle.field, Array(14).fill('#.#.#..#.#'), { '#': 'junk' });
    for (const y of [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19])
      for (let x = 0; x < 10; x++) if (isBody(battle.field, x, y)) battle.field.blocks[y][x] = null;
    battle.field.blocks[16][3] = battle.field.blocks[18][1] = { look: 'junk', piece: -1 };
    battle.field.blocks[18][5] = { look: 'junk', piece: -1 };
    expect(isCaught(battle.field, battle.body)).toBe(true);
    const events = press(battle, 'drop');
    expect(kinds(events)).toEqual(expect.arrayContaining(['trapped', 'freed']));
    expect(isCaught(battle.field, battle.body)).toBe(false);
  });
});

describe('прыжок', () => {
  it('место заняли: остаётся и открывает пасть с другой стороны', () => {
    const battle = openScene('spot');
    const events = press(battle, 'drop');
    expect(kinds(events)).toContain('stayed');
    expect(battle.body).toMatchObject({ x: 0, y: 17 });
    expect(battle.order).not.toBeNull();
    expect(battle.side).not.toBe('up');
  });
});

describe('несварение', () => {
  it('квадрат возвращается четырьмя блоками и закрывает последнюю метку', () => {
    const battle = openScene('burp');
    const events = press(battle, 'drop');
    expect(kinds(events)).toEqual(expect.arrayContaining(['burped', 'trapped', 'jumped']));
    expect(events.find(e => e.kind === 'burped')!.parts).toHaveLength(4);
    expect(battle.maxHp * EATER.secondPhaseFrom - battle.hp).toBe(EATER.damage.trap);
  });

  it('съеденное во второй фазе ждёт своего хода, места падения известны сразу', () => {
    const battle = openScene('side');
    battle.hp = battle.maxHp * EATER.secondPhaseFrom;
    battle.phase = 1;
    press(battle, 'right', 'drop');
    expect(battle.meals).toMatchObject([{ t: PIECE.O, left: EATER.digestMoves }]);
    for (let i = EATER.digestMoves; i > 0; i--) {
      expect(battle.meals[0].left).toBe(i);
      const events = press(battle, 'drop');
      expect(kinds(events).includes('burped')).toBe(i === 1);
    }
  });

  it('уголок возвращается зеркальным', () => {
    const [mirrored] = EATER_LEFTOVERS[PIECE.J];
    expect(mirrored.map(String).sort()).toEqual(['0,1', '1,1', '2,0', '2,1']); // это L
  });

  it('упавшее в открытую пасть доедает, и заказ остаётся выполнимым', () => {
    const battle = openScene('side');
    const [x] = openMouth(battle)[0];
    battle.meals = [
      { t: PIECE.O, look: COLORS[1], left: 1, drops: [{ shape: [[0, 0]], look: COLORS[1], x }] },
    ];
    const events = press(battle, 'left', 'left', 'left', 'left', 'drop');
    expect(kinds(events)).toContain('snacked');
    expect(openMouth(battle).every(([cx, cy]) => !blockAt(battle.field, cx, cy))).toBe(true);
  });
});

describe('последний кусок', () => {
  const inLast = (battle: EaterBattle) => battle.maxHp * EATER.last.from;

  it('пасть открыта всегда: после каждого хода есть заказ на две укладки и место прыжка', () => {
    const battle = startBattle(eater, { phase: LAST_PHASE, seed: 4 });
    battle.hp = battle.maxHp = 1e6;
    battle.isImmortal = true;
    for (let i = 0; i < 40; i++) {
      expect(battle.rest).toBeNull();
      expect(battle.order!.left).toBeGreaterThan(0);
      expect(battle.order!.left).toBeLessThanOrEqual(EATER.last.order.moves);
      const wanted = [battle.flyer!, ...battle.queue.next, ...(battle.queue.held ? [battle.queue.held] : [])];
      expect(wanted.map(piece => piece.t)).toContain(battle.order!.t);
      press(battle, ...(i % 3 ? (['left', 'left', 'left'] as const) : (['right', 'right'] as const)), 'drop');
    }
  });

  it('накормлен: сразу прыгает в объявленное место, а съеденное вылетает на следующем ходу', () => {
    const battle = openScene('snag');
    battle.field.blocks[18][2] = null; // метка слева открыта: просто кормление
    const { nextSpot } = battle;
    const events = press(battle, 'drop');
    expect(kinds(events)).toContain('jumped');
    expect(kinds(events)).not.toContain('trapped');
    expect(inLast(battle) - battle.hp).toBe(EATER.damage.feed);
    expect([battle.body.x, battle.body.y]).toEqual(nextSpot);
    expect(battle.meals).toMatchObject([{ t: PIECE.O, left: 1 }]);
    battle.flyer!.x = 0;
    expect(kinds(press(battle, 'drop'))).toContain('burped');
  });

  it('три метки закрыты: верная фигура застревает, урон и за кормление, и за ловушку', () => {
    const battle = openScene('snag');
    expect(isReadyToSnag(battle)).toBe(true);
    const events = press(battle, 'drop').filter(e => e.kind === 'damaged' || e.kind === 'trapped');
    expect(kinds(events)).toEqual(['damaged', 'trapped', 'damaged']);
    expect(inLast(battle) - battle.hp).toBe(EATER.damage.feed + EATER.damage.trap);
  });

  it('чужая фигура лечит, но не выше начала стадии', () => {
    const battle = openScene('snag');
    battle.order!.t = PIECE.I;
    battle.hp = inLast(battle) - 5;
    const events = press(battle, 'drop');
    expect(events.find(e => e.kind === 'healed')).toMatchObject({ points: 5 });
    expect(battle.hp).toBe(inLast(battle));
    expect(battle.bud).not.toBeNull();
  });

  it('пропущенный заказ: грызёт, плюёт и тут же просит снова, без отдыха', () => {
    const battle = openScene('snag');
    battle.order!.left = 1;
    battle.flyer!.x = 8;
    battle.flyer!.y = 8;
    expect(kinds(press(battle, 'drop'))).toEqual(expect.arrayContaining(['bitten', 'spat', 'ordered']));
    expect(battle.order!.left).toBe(EATER.last.order.moves);
  });

  it('не просит фигуру, дорогу к которой закроет кусок, уже летящий из живота', () => {
    const battle = createBattle(eater);
    // к пасти ведёт колодец в одну клетку: пролезет только палка
    const well = Array<string>(8).fill('####.#####');
    fillField(battle.field, [...well, ...Array<string>(3).fill('..........')], { '#': 'junk' });
    stackQueue(battle.queue, [PIECE.O, PIECE.I, PIECE.I, PIECE.T, PIECE.S]);
    placeOrder(battle, ['up']);
    expect(battle.order!.t).toBe(PIECE.I);
    // тот же колодец, но вот-вот накроет крышкой
    Object.assign(battle, {
      order: null,
      meals: [
        {
          t: PIECE.T,
          look: '',
          left: 1,
          drops: [
            {
              shape: [
                [0, 0],
                [1, 0],
                [2, 0],
              ],
              look: 'red',
              x: 3,
            },
          ],
        },
      ],
    });
    placeOrder(battle, ['up']);
    expect(battle.order).toBeNull();
  });

  it('дорога завалена: прогрызает её и просит то, что теперь пролезет', () => {
    const battle = createBattle(eater);
    jumpToPhase(eater, battle, LAST_PHASE);
    battle.steps = [];
    eater.scenes.find(s => s.id === 'gnaw')!.set(battle);
    const before = blocks(battle);
    settle(eater, battle);
    const gnawed = drainEvents(battle).find(e => e.kind === 'gnawed')!;
    expect(gnawed.blocks.length).toBeGreaterThan(0);
    expect(blocks(battle)).toBe(before - gnawed.blocks.length);
    expect(battle.side).toBe('up');
    expect(
      canReach(
        restingPlaces(battle.field, launch(battle.field, battle.order!.t, '', 0, 'down')),
        openMouth(battle),
      ),
    ).toBe(true);
  });

  it('стадия начинается и посреди отдыха: он забыт, пасть открыта', () => {
    const battle = openScene('trap');
    battle.hp = inLast(battle) + EATER.damage.trap;
    press(battle, 'right', 'drop');
    expect(battle.phase).toBe(LAST_PHASE);
    expect(battle.rest).toBeNull();
    expect(battle.order).not.toBeNull();
  });
});

describe('фазы и конец боя', () => {
  it('на половине здоровья начинается несварение, на нуле победа', () => {
    const battle = openScene('side');
    battle.hp = battle.maxHp * EATER.secondPhaseFrom + 1;
    expect(kinds(press(battle, 'right', 'drop'))).toContain('phase');
    expect(battle.phase).toBe(1);
    const last = openScene('side');
    last.hp = 1;
    press(last, 'right', 'drop');
    expect(last.status).toBe('won');
  });

  it('вход занят: поражение', () => {
    const battle = openScene('missed');
    fillField(battle.field, Array(20).fill('....#.....'), { '#': 'junk' });
    battle.flyer!.x = 0;
    act(eater, battle, 'drop');
    settle(eater, battle);
    expect(battle.status).toBe('lost');
  });
});

describe('случайная игра', () => {
  const ACTIONS: ArenaAction[] = ['left', 'right', 'cw', 'ccw', 'half', 'hold', 'down'];
  it('тело не пересекается с блоками, вход свободен, приёмы не ломают бой', async () => {
    for (let seed = 1; seed <= 6; seed++) {
      const battle = startBattle(eater, { seed, phase: seed % 3 });
      battle.isImmortal = true;
      battle.hp = battle.maxHp = 1e6;
      battle.phase = seed % 3;
      for (let i = 0; i < 60; i++) {
        for (let k = randomInt(0, 8); k > 0; k--) act(eater, battle, ACTIONS[randomInt(0, 6)]);
        if (random(0, 1) < 0.3) eater.tricks[randomInt(0, eater.tricks.length - 1)].run(battle);
        settle(eater, battle);
        act(eater, battle, 'drop');
        settle(eater, battle);
        for (const index of battle.field.body) {
          const [x, y] = cellAt(battle.field, index);
          expect(blockAt(battle.field, x, y)).toBeNull();
          expect(y).toBeGreaterThanOrEqual(EATER.topRows);
        }
        expect(battle.body.growths.length).toBeLessThanOrEqual(EATER.maxGrowths);
        expect(Boolean(battle.order) || Boolean(battle.rest)).toBe(true);
        drainEvents(battle);
      }
    }
  });
});

it('каждый приём стенда доигрывает до конца', () => {
  for (const trick of eater.tricks) {
    const battle = startBattle(eater, { seed: 9 });
    trick.run(battle);
    for (let i = 0; i < 900 && battle.steps.length; i++) tickBattle(eater, battle, 16);
    expect(battle.steps, trick.id).toEqual([]);
    expect(battle.stage, trick.id).toBe('flight');
  }
});

it('на вкладке «Облик» в каждой фазе есть босс, фигура и прицел', () => {
  eater.phases.forEach((_, phase) => {
    const battle = createBattle(eater);
    if (phase) jumpToPhase(eater, battle, phase);
    battle.steps = [];
    eater.showcase(battle);
    expect(drawnField(battle.field).some(row => row.includes('BBB'))).toBe(true);
    expect(battle.flyer).not.toBeNull();
    expect(foresee(battle)).toBe('right');
  });
});
