import { describe, expect, it } from 'vitest';
import { COLORS, PIECE } from '../src/domain/config/shared/piece-shapes';
import { EATER, EATER_LEFTOVERS } from '../src/domain/config/modes/legend-eater';
import { BOSS_DAMAGE } from '../src/domain/config/modes/boss-fight';
import { random, randomInt, seededRandom, setRandomSource } from '../src/domain/common/random';
import { drainEvents } from '../src/domain/arena/battle';
import { blockAt, cellAt, fillField, isBody } from '../src/domain/arena/field';
import { type ArenaAction, act, createBattle, jumpToPhase, tickBattle } from '../src/domain/arena/legend';
import { standBody } from '../src/domain/arena/mechanics/body-in-field';
import { isCaught } from '../src/domain/arena/mechanics/side-trap';
import { eater } from '../src/domain/mechanics/legends/eater/eater';
import { type EaterBattle, foresee, openMouth } from '../src/domain/mechanics/legends/eater/eater-state';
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
      // первая из «Дальше» уже вышла на поле
      const coming = [battle.flyer!, ...battle.queue.next.slice(0, EATER.order.moves - 1)].map(p => p.t);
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
    expect(kinds(events).slice(2, 5)).toEqual(['trapped', 'damaged', 'jumped']);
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

  it('прыгать некуда: прогрызает выход, и та же ловушка дважды не считается', () => {
    const battle = openScene('trap');
    fillField(battle.field, Array(14).fill('#.#.#..#.#'), { '#': 'junk' });
    for (const y of [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19])
      for (let x = 0; x < 10; x++) if (isBody(battle.field, x, y)) battle.field.blocks[y][x] = null;
    battle.field.blocks[16][3] = battle.field.blocks[18][1] = { look: 'junk', piece: -1 };
    battle.field.blocks[18][5] = { look: 'junk', piece: -1 };
    expect(isCaught(battle.field, battle.body)).toBe(true);
    const events = press(battle, 'drop');
    expect(kinds(events)).toEqual(expect.arrayContaining(['trapped', 'freed', 'stayed']));
    expect(isCaught(battle.field, battle.body)).toBe(false);
    expect(battle.body).toMatchObject({ x: 2, y: 17 });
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
    expect(lost(battle) - battle.maxHp * EATER.secondPhaseFrom).toBe(EATER.damage.trap);
  });

  it('съеденное во второй фазе ждёт своего хода, места падения известны сразу', () => {
    const battle = openScene('side');
    battle.hp = battle.maxHp * EATER.secondPhaseFrom;
    battle.phase = 1;
    press(battle, 'right', 'drop');
    expect(battle.meals).toMatchObject([{ t: PIECE.O, left: EATER.digestMoves }]);
    battle.body.x = 2; // дальше бросаем в стороне от него
    for (let i = EATER.digestMoves; i > 0; i--) {
      expect(battle.meals[0].left).toBe(i);
      const { events } = { events: press(battle, 'drop') };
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
      const battle = startBattle(eater, { seed, phase: seed % 2 });
      battle.isImmortal = true;
      battle.hp = battle.maxHp = 1e6;
      if (seed % 2) battle.phase = 1;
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
