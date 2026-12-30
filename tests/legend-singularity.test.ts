/** Сингулярность: правила боя, стадии и готовые ситуации */
import { describe, expect, it } from 'vitest';
import { SINGULARITY } from '../src/domain/config/modes/legend-singularity';
import { PIECE } from '../src/domain/config/shared/piece-shapes';
import { drainEvents } from '../src/domain/arena/battle';
import type { Direction } from '../src/domain/arena/direction';
import { blockAt, blocksWhere, putBlock, rectCells } from '../src/domain/arena/field';
import { canAdvance, flyerCells } from '../src/domain/arena/flight';
import { type ArenaAction, act, createBattle, jumpToPhase, tickBattle } from '../src/domain/arena/legend';
import { cornerCells, faceCells, shellCells } from '../src/domain/arena/mechanics/core-body';
import { readyFaces } from '../src/domain/arena/mechanics/ready-faces';
import type {
  SingularityBattle,
  SingularityEvent,
} from '../src/domain/mechanics/legends/singularity/singularity-state';
import { singularity } from '../src/domain/mechanics/legends/singularity/singularity';
import { putAndSettle, settle, startBattle } from './arena-helpers';

const { damage, hp: FULL_HP, phases, ms } = SINGULARITY;
type Kind = SingularityEvent['kind'];

// бой без глаза: иначе он вмешается в урон
function quiet(phase = 0) {
  const battle = startBattle(singularity, { phase });
  Object.assign(battle, { eye: null, eyeRest: 99, rest: 99, threat: null });
  drainEvents(battle);
  return battle;
}
function openScene(id: string) {
  const scene = singularity.scenes.find(s => s.id === id)!;
  const battle = createBattle(singularity);
  if (scene.phase) jumpToPhase(singularity, battle, scene.phase);
  battle.steps = [];
  scene.set(battle);
  settle(singularity, battle);
  return battle;
}
function play(battle: SingularityBattle, ...actions: ArenaAction[]) {
  for (const action of actions) act(singularity, battle, action);
  return settle(singularity, battle);
}
const fill = (battle: SingularityBattle, cells: [number, number][]) => {
  for (const cell of cells) putBlock(battle.field, cell, 'junk');
};
const kinds = (battle: SingularityBattle) => drainEvents(battle).map(event => event.kind);
const has = (battle: SingularityBattle, kind: Kind) => kinds(battle).includes(kind);
const count = (battle: SingularityBattle) => blocksWhere(battle.field, () => true).length;
const entries = (battle: SingularityBattle) => battle.queue.next.map(piece => piece.dir);
const lost = (battle: SingularityBattle) => FULL_HP * phases[battle.phase] - battle.hp;

describe('урон', () => {
  it('готовая грань ждёт разрядки: сама по себе урона не даёт', () => {
    const battle = openScene('face');
    drainEvents(battle);
    play(battle, 'drop');
    expect(battle.hp).toBe(FULL_HP);
    expect(has(battle, 'faceReady')).toBe(true);
    expect(readyFaces(battle.field, battle.core)).toEqual(['down']);
  });

  it('F бьёт за каждую готовую грань, три грани дают заряд', () => {
    const battle = quiet();
    fill(battle, [
      ...faceCells(battle.core, 'down'),
      ...faceCells(battle.core, 'left'),
      [6, 6],
      [9, 5],
      [9, 3],
    ]);
    play(battle, 'power');
    expect(FULL_HP - battle.hp).toBe(2 * damage.face);
    expect([battle.marks, battle.charge]).toEqual([2, 0]);
    expect(blockAt(battle.field, 6, 6)).not.toBeNull();
    expect([6, 5, 4, 3].map(y => Boolean(blockAt(battle.field, 9, y)))).toEqual([true, false, true, false]);
    expect(battle.flyer).not.toBeNull();
    fill(battle, faceCells(battle.core, 'up'));
    play(battle, 'power');
    expect([battle.marks, battle.charge]).toEqual([0, 1]);
  });

  it('без готовой грани F только отвечает отказом', () => {
    const battle = quiet();
    play(battle, 'power');
    expect(battle.hp).toBe(FULL_HP);
    expect(has(battle, 'dischargeRefused')).toBe(true);
  });

  it('28 клеток контура взрываются сами: только урон оболочки, заряд и втягивание остатков', () => {
    const battle = openScene('shell');
    drainEvents(battle);
    play(battle, 'half', 'drop');
    const events = drainEvents(battle);
    const burst = events.find(e => e.kind === 'shellBurst')!;
    expect(burst.blocks).toHaveLength(28);
    expect(FULL_HP - battle.hp).toBe(damage.shell);
    expect(battle.charge).toBe(1);
    const pulled = events.find(e => e.kind === 'pulled')!;
    for (const { x, y } of pulled.moves) expect(blockAt(battle.field, x, y)).not.toBeNull();
    expect(events.map(e => e.kind)).not.toContain('faceReady');
  });

  it('блок в глазу бьёт сильнее грани, и глаз отдыхает', () => {
    const battle = openScene('eye');
    play(battle, 'up', 'drop');
    expect(FULL_HP - battle.hp).toBe(damage.eye);
    expect(battle.eye).toBeNull();
  });

  it('глаз и последняя клетка оболочки в один ход: урон складывается', () => {
    const battle = openScene('shell');
    battle.eye = { cell: [9, 6], dir: 'down', left: 3 };
    play(battle, 'half', 'drop');
    expect(FULL_HP - battle.hp).toBe(damage.eye + damage.shell);
  });
});

describe('вход', () => {
  it('в первой стадии стороны по кругу: сверху, справа, снизу, слева', () => {
    const battle = createBattle(singularity);
    expect(entries(battle)).toEqual(['down', 'left', 'up', 'right', 'down']);
  });

  it('во второй обход разворачивается, и это видно заранее в очереди', () => {
    const battle = quiet(1);
    for (let i = 0; i < SINGULARITY.stages[1].reverseEvery && !has(battle, 'courseReversed'); i++) {
      battle.field.blocks.forEach(row => row.fill(null));
      play(battle, 'drop');
    }
    expect(battle.course.step).toBe(-1);
  });

  it('в третьей видны стороны трёх ближайших, подряд не больше двух одинаковых', () => {
    const battle = quiet(2);
    const seen: Direction[] = [];
    for (let i = 0; i < 60; i++) {
      battle.field.blocks.forEach(row => row.fill(null));
      battle.hp = FULL_HP * phases[2];
      play(battle, 'drop');
      seen.push(battle.flyer!.dir);
    }
    expect(battle.queue.next.map(p => Boolean(p.isDirHidden))).toEqual([false, false, false, true, true]);
    expect(seen.slice(8).some((dir, i, all) => dir === all[i + 1] && dir === all[i + 2])).toBe(false);
    expect(new Set(seen).size).toBe(4);
  });

  it('Q и E меняют край только этой фигуры и тратят заряд', () => {
    const battle = quiet();
    const next = entries(battle);
    play(battle, 'powerLeft');
    expect(battle.flyer!.dir).toBe('down');
    battle.charge = 1;
    play(battle, 'powerLeft');
    expect([battle.flyer!.dir, battle.charge]).toEqual(['right', 0]);
    expect(entries(battle)).toEqual(next);
    battle.charge = 1;
    play(battle, 'powerRight');
    expect(battle.flyer!.dir).toBe('down');
  });

  it('соседний край занят: отказ, заряд цел', () => {
    const battle = quiet();
    battle.charge = 1;
    fill(battle, rectCells(0, 7, 2, 6));
    play(battle, 'powerLeft');
    expect([battle.flyer!.dir, battle.charge]).toEqual(['down', 1]);
    expect(has(battle, 'turnRefused')).toBe(true);
  });

  it('вход занят: без заряда поражение, с зарядом окно и спасение', () => {
    for (const charge of [0, 1]) {
      const battle = quiet();
      battle.charge = charge;
      battle.queue.next[0].dir = 'left';
      fill(battle, rectCells(14, 7, 6, 6));
      play(battle, 'drop');
      if (!charge) {
        expect(battle.status).toBe('lost');
        continue;
      }
      expect(battle.rescue!.dirs.sort()).toEqual(['down', 'up']);
      play(battle, 'left', 'powerRight');
      expect(battle.flyer!.dir).toBe('up');
      expect([battle.status, battle.charge, battle.rescue]).toEqual(['play', 0, null]);
    }
  });

  it('окно спасения не вечное', () => {
    const battle = quiet();
    battle.charge = 1;
    battle.queue.next[0].dir = 'left';
    fill(battle, rectCells(14, 7, 6, 6));
    play(battle, 'drop');
    tickBattle(singularity, battle, ms.rescue + 1);
    tickBattle(singularity, battle, 1);
    expect(battle.status).toBe('lost');
    expect(has(battle, 'rescueClosed')).toBe(true);
  });

  it('Hold в занятый вход не срабатывает', () => {
    const battle = quiet();
    battle.flyer!.y = 4;
    fill(battle, rectCells(7, 0, 6, 1));
    const { id } = battle.flyer!;
    play(battle, 'hold');
    expect([battle.flyer!.id, battle.status]).toEqual([id, 'play']);
    expect(has(battle, 'holdRefused')).toBe(true);
  });

  it('сытое ядро второй промах не втягивает, а через несколько фигур снова может', () => {
    const battle = quiet();
    const miss = () => putAndSettle(singularity, battle, PIECE.O, 0, 18);
    miss();
    expect(battle.fed).toBe(SINGULARITY.fedMoves);
    miss();
    expect(count(battle)).toBe(4);
    for (let i = 0; i < SINGULARITY.fedMoves; i++) {
      battle.field.blocks.forEach(row => row.fill(null));
      play(battle, 'drop');
    }
    battle.field.blocks.forEach(row => row.fill(null));
    miss();
    expect(count(battle)).toBe(0);
  });

  it('фигуру, пролетевшую мимо, ядро всасывает и лечится не выше порога стадии', () => {
    const battle = quiet();
    battle.hp = FULL_HP - 5;
    putAndSettle(singularity, battle, PIECE.O, 0, 18);
    expect([battle.hp, count(battle)]).toEqual([FULL_HP, 0]);
    expect(has(battle, 'missSwallowed')).toBe(true);
  });
});

it('промах дёргает к ядру и постройку: засыпанная дыра закрывается', () => {
  const battle = openScene('flyBy');
  const before = battle.hp;
  expect(readyFaces(battle.field, battle.core)).toEqual([]);
  play(battle, ...Array<ArenaAction>(9).fill('left'), 'drop');
  expect(battle.hp - before).toBe(SINGULARITY.heal.flyBy);
  expect(readyFaces(battle.field, battle.core)).toEqual(['down']);
});

describe('угрозы', () => {
  it('вдох закрывает дыры и сам замыкает контур', () => {
    const battle = openScene('inhale');
    const before = battle.hp;
    drainEvents(battle);
    play(battle, 'drop');
    const seen = kinds(battle);
    expect(seen.indexOf('inhaleCharging')).toBeLessThan(seen.indexOf('shellBurst'));
    expect(before - battle.hp).toBe(damage.shell);
  });

  it('перед вдохом фигуру сносит к середине грани', () => {
    const battle = quiet(1);
    battle.threat = { kind: 'inhale', left: 2 };
    const middle = battle.flyer!.x;
    play(battle, 'left', 'left', 'left');
    const { x } = battle.flyer!;
    expect(x).toBeLessThan(middle);
    tickBattle(singularity, battle, SINGULARITY.driftPauseMs);
    expect(Math.abs(battle.flyer!.x - x) + Math.abs(battle.flyer!.y)).toBeGreaterThan(0);
    expect(has(battle, 'drifted')).toBe(true);
  });

  it('полной гранью ядро давится, недостроенную съедает и лечится', () => {
    const full = openScene('gulp');
    play(full, 'drop');
    play(full, 'drop');
    expect(lost(full)).toBe(damage.choke);
    expect(full.marks).toBe(1);

    const eaten = quiet(2);
    fill(eaten, faceCells(eaten.core, 'right').slice(0, 4));
    eaten.hp -= 100;
    const before = eaten.hp;
    eaten.threat = { kind: 'gulp', left: 1, dir: 'right' };
    eaten.flyer = null;
    putAndSettle(singularity, eaten, PIECE.O, 13, 8, 'left');
    expect(eaten.hp - before).toBe(4 * SINGULARITY.heal.gulpBlock);
  });

  it('поворот постройки везёт блоки и глаз, а очередь остаётся', () => {
    const battle = quiet(3);
    fill(battle, faceCells(battle.core, 'right'));
    battle.eye = { cell: [7, 6], dir: 'down', left: 9 };
    battle.threat = { kind: 'spin', left: 1, quarter: 1 };
    const next = entries(battle);
    battle.flyer = null;
    putAndSettle(singularity, battle, PIECE.O, 13, 13, 'left');
    expect(readyFaces(battle.field, battle.core)).toEqual(['down']);
    expect(battle.eye).toMatchObject({ cell: [13, 7], dir: 'left' });
    expect([battle.flyer!.dir, ...entries(battle).slice(0, -1)]).toEqual(next);
  });

  it('у входа башня: разрядка до поворота спасает, иначе нужен заряд', () => {
    const ready = openScene('spin');
    play(ready, 'power');
    play(ready, 'power');
    play(ready, 'drop');
    expect([ready.status, ready.rescue]).toEqual(['play', null]);
    expect(canAdvance(ready.field, ready.flyer!)).toBe(true);
    const late = openScene('spin');
    play(late, 'drop');
    expect(late.rescue).not.toBeNull();
  });
});

describe('последняя стадия', () => {
  it('рост ждёт четыре фигуры, съедает ближний слой, остальное остаётся и грань становится длиннее', () => {
    const battle = quiet(3);
    battle.hp = FULL_HP * phases[4];
    const near = shellCells(battle.core).slice(0, 5);
    for (let i = 0; i < SINGULARITY.warnMoves.grow + 1; i++) {
      expect(battle.phase).toBe(3);
      battle.field.blocks.forEach(row => row.fill(null));
      fill(battle, [...near, [9, 5]]);
      play(battle, 'drop');
    }
    expect(battle.phase).toBe(4);
    expect(battle.core).toEqual({ x: 6, y: 6, size: 8 });
    expect(shellCells(battle.core)).toHaveLength(36);
    expect(blockAt(battle.field, 9, 5)).not.toBeNull();
    for (const [x, y] of near) expect(blockAt(battle.field, x, y)).toBeNull();
  });

  it('последний шанс: контур до роста ещё можно взорвать', () => {
    const battle = openScene('grow');
    expect(battle.threat).toMatchObject({ kind: 'grow', left: 4 });
    play(battle, 'drop');
    expect(battle.hp).toBe(FULL_HP * phases[4] - damage.shell);
    expect(battle.phase).toBe(3);
  });

  it('момент из заметки: вход слева занят, заряд заводит квадрат снизу, оболочка добивает босса', () => {
    const battle = openScene('finale');
    expect(battle.rescue).not.toBeNull();
    play(battle, 'powerLeft');
    expect(battle.flyer!.dir).toBe('up');
    expect(flyerCells(battle.flyer!)).toHaveLength(4);
    play(battle, 'drop');
    expect(battle.status).toBe('won');
  });

  it('в «Последнем заряде» без поворота бой проигран', () => {
    const battle = openScene('finale');
    tickBattle(singularity, battle, battle.rescue!.left + 1);
    tickBattle(singularity, battle, 1);
    expect(battle.status).toBe('lost');
  });
});

describe('стенд', () => {
  it('уголок закрывает угол и две грани сразу', () => {
    const battle = openScene('corner');
    play(battle, 'half', 'left', 'left', 'drop');
    expect(readyFaces(battle.field, battle.core)).toEqual(['down', 'right']);
    expect(blockAt(battle.field, ...cornerCells(battle.core)[0])).not.toBeNull();
  });

  it('первая грань и заряд играются по подсказке', () => {
    const face = openScene('face');
    play(face, 'drop');
    play(face, 'power');
    expect(FULL_HP - face.hp).toBe(damage.face);
    const charge = openScene('charge');
    play(charge, 'power');
    play(charge, 'powerRight');
    expect(charge.flyer!.dir).toBe('left');
  });

  it('каждый приём играется в каждой стадии и не ломает бой', () => {
    for (let phase = 0; phase < phases.length; phase++)
      for (const trick of singularity.tricks) {
        const battle = startBattle(singularity, { phase });
        play(battle, 'drop');
        trick.run(battle);
        settle(singularity, battle);
        expect(battle.status, `${trick.id} в стадии ${phase}`).toBe('play');
        play(battle, 'drop');
        expect(battle.status, `${trick.id} в стадии ${phase}`).toBe('play');
      }
  });

  it('бой проходит все стадии по порядку до победы', () => {
    const battle = startBattle(singularity);
    battle.isImmortal = true;
    const seen = [battle.phase];
    for (let i = 0; i < 400 && battle.status === 'play'; i++) {
      battle.field.blocks.forEach(row => row.fill(null));
      fill(battle, faceCells(battle.core, 'down').concat(faceCells(battle.core, 'up')));
      play(battle, 'power');
      if (battle.status !== 'play') break;
      battle.field.blocks.forEach(row => row.fill(null));
      play(battle, 'drop');
      if (battle.phase !== seen.at(-1)) seen.push(battle.phase);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4]);
    expect(battle.status).toBe('won');
  });
});
