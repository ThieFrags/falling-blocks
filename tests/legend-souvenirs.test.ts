// Сувениры и причмочки забега в боях с легендарными боссами.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FusionId, LegendKey, Point, RelicId, SouvenirId, UpgradeId } from '../src/domain/types';
import { dice, randomInt, seededRandom, setRandomSource } from '../src/domain/common/random';
import { keys } from '../src/domain/common/utils';
import { TOOLS } from '../src/domain/config/shared/tool-prices';
import { COLORS, PIECE } from '../src/domain/config/shared/piece-shapes';
import { RELICS, SOUVENIRS, UPGRADES } from '../src/domain/content/cards';
import { FUSIONS } from '../src/domain/content/fusions';
import { type AnyBattle, drainEvents, hit } from '../src/domain/arena/battle';
import { blockAt, blocksWhere, fillField, isBody, isInside } from '../src/domain/arena/field';
import { type Flyer, flyerCells, launch } from '../src/domain/arena/flight';
import { type ArenaAction, act, jumpToPhase, lockFlyer } from '../src/domain/arena/legend';
import { shellCells } from '../src/domain/arena/mechanics/core-body';
import { trapMarks } from '../src/domain/arena/mechanics/side-trap';
import { cat, game, legend, run, tools } from '../src/domain/state/state';
import type { ArchitectBattle } from '../src/domain/mechanics/legends/architect/architect-works';
import type { EaterBattle } from '../src/domain/mechanics/legends/eater/eater-state';
import type { KeeperBattle } from '../src/domain/mechanics/legends/keeper/keeper-copy';
import type { MagnitudeBattle } from '../src/domain/mechanics/legends/magnitude/turn-poles';
import type { SingularityBattle } from '../src/domain/mechanics/legends/singularity/singularity-state';
import type { TwinsBattle } from '../src/domain/mechanics/legends/twins/twins-battle';
import { LEGEND_ORDER } from '../src/domain/mechanics/legends/legend-list';
import { openRunLegend } from '../src/domain/mechanics/legends/legend-match';
import { applyLegendTool, feedLegendCat, startLegendFury } from '../src/domain/mechanics/legends/souvenirs';
import { stage } from '../src/domain/ports/ports';
import { drawnField, settle } from './arena-helpers';
import { startMatch } from './helpers';

const RED = '#ff5d6c',
  LOOKS = { '#': 'junk' };
const UPRIGHT = {
  m: [
    [0, 1],
    [0, 1],
    [0, 1],
    [0, 1],
  ],
}; // палка стоймя

beforeEach(() => {
  startMatch('rogue');
  run.lives = 3;
  vi.mocked(stage.play).mockClear();
});

interface Battles {
  magnitude: MagnitudeBattle;
  twins: TwinsBattle;
  eater: EaterBattle;
  keeper: KeeperBattle;
  architect: ArchitectBattle;
  singularity: SingularityBattle;
}
interface Build {
  souvenirs?: SouvenirId[];
  cards?: Partial<Record<UpgradeId, number>>;
  relics?: RelicId[];
  fusions?: FusionId[];
  phase?: number;
  seed?: number;
}

// бой, в котором первая фигура уже летит; ресурсов хватает на всё
function enter<K extends LegendKey>(
  key: K,
  { souvenirs = keys(SOUVENIRS), cards = {}, relics = [], fusions = [], phase = 0, seed = 1 }: Build = {},
) {
  setRandomSource(seededRandom(seed));
  Object.assign(run, {
    souvenirs: [...souvenirs],
    cards,
    relics,
    fusions,
    furyLeft: 0,
    fury: 0,
    hasHit: false,
    quietPieces: 0,
  });
  Object.assign(legend, { key, battle: null, isRun: true, isPaused: false });
  openRunLegend();
  legend.stage = 'fight';
  Object.assign(tools.stock, { S: 99, I: 99, Y: 99 });
  cat.fish = 9;
  const battle = legend.battle as unknown as Battles[K];
  if (phase) jumpToPhase(legend.logic!, battle, phase);
  settle(legend.logic!, battle);
  drainEvents(battle as AnyBattle);
  return battle;
}
const finish = (battle: AnyBattle) => settle(legend.logic!, battle);
const use = (battle: AnyBattle, k: Parameters<typeof applyLegendTool>[0]) => {
  applyLegendTool(k);
  return finish(battle);
};
const press = (battle: AnyBattle, action: ArenaAction) => act(legend.logic!, battle, action);

// уложить фигуру в точное место
function put(battle: AnyBattle, t: number, x: number, y: number, extra: Partial<Flyer> = {}) {
  battle.flyer = { ...launch(battle.field, t, '#38c6ea', battle.flyer!.id, 'down'), x, y, ...extra };
  lockFlyer(legend.logic!, battle);
  return finish(battle);
}

const overlaps = ({ field }: AnyBattle, flyer: Flyer) =>
  flyerCells(flyer).some(([x, y]) => isInside(field, x, y) && (blockAt(field, x, y) || isBody(field, x, y)));

describe('любой босс переживает любую сборку', () => {
  const allCards = Object.fromEntries(keys(UPGRADES).map(id => [id, UPGRADES[id].max])) as Record<
    UpgradeId,
    number
  >;
  const ACTIONS: ArenaAction[] = [
    'left',
    'right',
    'cw',
    'ccw',
    'half',
    'up',
    'down',
    'hold',
    'power',
    'powerLeft',
    'powerRight',
  ];

  it.each(LEGEND_ORDER.flatMap(key => [1, 2, 3].map(seed => [key, seed] as const)))(
    '%s, партия %i',
    (key, seed) => {
      const battle = enter(key, { cards: allCards, relics: keys(RELICS), fusions: keys(FUSIONS), seed });
      run.lives = 99;
      for (let move = 0; move < 120 && battle.status === 'play'; move++) {
        Object.assign(tools.stock, { S: 99, I: 99, Y: 99 });
        Object.assign(cat, { fish: 9 });
        if (dice() < 0.5) {
          const tool = keys(TOOLS)[randomInt(0, keys(TOOLS).length - 1)];
          use(battle, tool);
        } else if (dice() < 0.3) {
          feedLegendCat();
          finish(battle);
        }
        if (run.fury >= 100) startLegendFury();
        if (battle.status !== 'play') break;
        expect(battle.hp).toBeGreaterThan(0);
        expect(battle.flyer && overlaps(battle, battle.flyer)).toBe(false);
        for (let i = 0; i < 6; i++) {
          press(battle, ACTIONS[randomInt(0, ACTIONS.length - 1)]);
          if (battle.status === 'play') finish(battle);
        }
        press(battle, 'drop');
        if (battle.status === 'play') finish(battle);
        const { eyes } = battle as AnyBattle & { eyes?: Record<string, { hp: number }> };
        if (eyes) expect(Object.values(eyes).reduce((sum, eye) => sum + eye.hp, 0)).toBe(battle.hp);
      }
      expect(['play', 'won']).toContain(battle.status);
    },
  );
});

describe('причмочки', () => {
  it('удар: прибавки складываются, «С ноги» только первый раз, ярость удваивает', () => {
    const battle = enter('keeper', { cards: { kick: 1 } });
    hit(battle, 10, 'test');
    expect(battle.maxHp - battle.hp).toBe(20);
    hit(battle, 10, 'test');
    expect(battle.maxHp - battle.hp).toBe(30);
    run.furyLeft = 1;
    hit(battle, 10, 'test');
    expect(battle.maxHp - battle.hp).toBe(50);
  });

  it('удар по одному из Близнецов усиливается один раз, и сумма здоровья сходится', () => {
    const battle = enter('twins', { cards: { kick: 1 } });
    fillField(battle.field, ['#'.repeat(battle.field.width - 1) + '.'], LOOKS);
    const { width, height } = battle.field;
    battle.wait = null;
    put(battle, PIECE.I, width - 2, height - 4, UPRIGHT);
    const { up, down } = battle.eyes;
    expect(down.maxHp - down.hp).toBe(20);
    expect(up.hp + down.hp).toBe(battle.hp);
  });

  it('ряд приносит ресурсы, рыбу и ярость, как в комнате', () => {
    const battle = enter('keeper', { cards: { pockets: 3 } });
    const before = [tools.stock.S + tools.stock.I + tools.stock.Y, cat.fish, game.lines];
    for (let i = 0; i < 5; i++) {
      fillField(battle.field, ['#########.'], LOOKS);
      put(battle, PIECE.I, 8, battle.field.height - 4, UPRIGHT);
    }
    expect(game.lines - before[2]).toBe(5);
    expect(cat.fish).toBeGreaterThan(before[1]);
    expect(tools.stock.S + tools.stock.I + tools.stock.Y).toBeGreaterThan(before[0]);
    expect(run.fury).toBeGreaterThan(0);
  });

  it('большая группа одного цвета бьёт босса, блоки остаются, но второй раз не считаются', () => {
    const battle = enter('keeper');
    const color = battle.queue.next[0].look;
    fillField(battle.field, ['rrrrr.....', 'rrrrr.....', 'rrrrr.....'], { r: color });
    const red = blocksWhere(battle.field, () => true).length;
    put(battle, PIECE.O, 7, battle.field.height - 2);
    const first = battle.maxHp - battle.hp;
    expect(first).toBe(Math.round(red * 1.2));
    expect(blocksWhere(battle.field, () => true)).toHaveLength(red + 4);
    put(battle, PIECE.O, 7, battle.field.height - 4);
    expect(battle.maxHp - battle.hp).toBe(first);
  });

  it('комбо это ходы подряд с уроном: бьёт со второго', () => {
    const battle = enter('keeper');
    const damages: number[] = [];
    for (let i = 0; i < 3; i++) {
      const before = battle.hp;
      fillField(battle.field, ['#########.'], LOOKS);
      put(battle, PIECE.I, 8, battle.field.height - 4, UPRIGHT);
      damages.push(before - battle.hp);
    }
    expect(damages).toEqual([10, 14, 16]);
  });

  it('«Палочный экспресс»: каждая палка даёт к комбо ещё один ход', () => {
    const battle = enter('keeper', { relics: ['stick', 'runup'], fusions: ['express'] });
    const damages: number[] = [];
    for (let i = 0; i < 2; i++) {
      const before = battle.hp;
      fillField(battle.field, ['#########.'], LOOKS);
      put(battle, PIECE.I, 8, battle.field.height - 4, UPRIGHT);
      damages.push(before - battle.hp);
    }
    // комбо ×2, потом ×4, а с него работает и «Разгон»
    expect(damages).toEqual([14, 28]);
  });

  it('«Краскобомба»: динамит достаёт и дальние блоки того же цвета, они остаются', () => {
    const battle = enter('keeper', {
      souvenirs: ['tnt'],
      relics: ['shrapnel', 'spread'],
      fusions: ['paintBomb'],
    });
    const [red, blue] = COLORS;
    fillField(battle.field, ['r.....r.br'], { r: red, b: blue });
    applyLegendTool('tnt');
    Object.assign(battle.flyer!, { x: 0, y: 5 });
    press(battle, 'drop');
    finish(battle);
    expect(battle.maxHp - battle.hp).toBe(Math.round(2.5 + 2 * 0.8));
    expect(drawnField(battle.field).at(-1)).not.toMatch(/^[^.]/);
    expect(blocksWhere(battle.field, () => true)).toHaveLength(3);
  });

  it('ярость держится три фигуры, время её не жжёт', () => {
    const battle = enter('keeper');
    run.fury = 100;
    startLegendFury();
    hit(battle, 10, 'test');
    expect(battle.maxHp - battle.hp).toBe(20);
    for (let left = 2; left >= 0; left--) {
      press(battle, 'drop');
      finish(battle);
      expect([run.furyBlasts, run.furyLeft > 0]).toEqual([left, left > 0]);
    }
  });

  it('вторая рука: два обмена за фигуру', () => {
    const battle = enter('keeper', { relics: ['secondHand'] });
    press(battle, 'hold');
    finish(battle);
    expect(battle.queue.canHold).toBe(true);
    press(battle, 'hold');
    finish(battle);
    expect(battle.queue.canHold).toBe(false);
  });

  it('палки и желе приходят по счёту', () => {
    const battle = enter('keeper', { relics: ['stick', 'friend'] });
    const given: { t: number; isJelly?: boolean }[] = [];
    run.made = 0;
    for (let i = 0; i < 14; i++) {
      const piece = { id: 1000 + i, t: PIECE.O, look: '', dir: 'down' as const };
      battle.perks!.dress(piece, battle.queue);
      given.push(piece);
    }
    expect([given[7].t, given[6].t, given[13].isJelly, given[12].isJelly]).toEqual([
      PIECE.I,
      PIECE.O,
      true,
      undefined,
    ]);
  });

  it('желе протекает в дырки своих столбцов', () => {
    const battle = enter('keeper', { relics: ['friend'] });
    fillField(battle.field, ['##........', '..........'], LOOKS);
    put(battle, PIECE.O, 0, battle.field.height - 4, { isJelly: true });
    expect(drawnField(battle.field).slice(-3)).toEqual(['##........', '##........', '##........']);
  });
});

describe('сувениры', () => {
  it('динамит ломает всё вокруг, фигура выходит снова, ход не потрачен', () => {
    const battle = enter('keeper', { souvenirs: ['tnt'] });
    fillField(battle.field, ['####......', '####......', '####......'], LOOKS);
    const { t } = battle.flyer!,
      { moves } = battle;
    applyLegendTool('tnt');
    expect([battle.flyer!.isTnt, battle.queue.next[0].t]).toEqual([true, t]);
    Object.assign(battle.flyer!, { x: 1, y: 5 });
    press(battle, 'drop');
    finish(battle);
    expect(blocksWhere(battle.field, () => true)).toHaveLength(6);
    expect([battle.flyer!.t, battle.moves, battle.maxHp - battle.hp]).toEqual([t, moves, 15]);
  });

  it('без сувенира и без ресурсов ничего не происходит', () => {
    const battle = enter('keeper', { souvenirs: ['tnt'] });
    use(battle, 'cart');
    tools.stock.Y = 0;
    applyLegendTool('tnt');
    expect(battle.flyer!.isTnt).toBeUndefined();
  });

  it('ведро заливает самые глубокие пустоты, и собранный ряд бьёт босса', () => {
    const battle = enter('keeper', { souvenirs: ['bucket'] });
    fillField(battle.field, ['....######', '####..####'], LOOKS);
    use(battle, 'bucket');
    expect(battle.maxHp - battle.hp).toBe(10);
    expect(drawnField(battle.field).at(-1)).toBe('....######');
  });

  it('вагонетка на Магнитуде сносит ряды у того полюса, куда тянет', () => {
    const battle = enter('magnitude', { souvenirs: ['cart'] });
    battle.schedule.dir = 'up';
    battle.flyer!.dir = 'up';
    battle.flyer!.y = 15;
    for (const x of [0, 1, 2])
      for (const y of [0, 1, 2]) battle.field.blocks[y][x] = { look: 'junk', piece: -1 };
    use(battle, 'cart');
    expect(drawnField(battle.field).slice(0, 2)).toEqual(['###.......', '..........']);
    expect(battle.maxHp - battle.hp).toBe(16);
  });

  it('магнит складывает цвет в кучу и никого не теряет', () => {
    const battle = enter('keeper', { souvenirs: ['magnet'] });
    const color = battle.queue.next[0].look;
    fillField(battle.field, ['r..r..r..r', 'r#.r..r#.r'], { r: color, '#': 'junk' });
    use(battle, 'magnet');
    const reds = blocksWhere(battle.field, block => block.look === color);
    expect(reds).toHaveLength(8);
    expect(Math.max(...reds.map(b => b.x)) - Math.min(...reds.map(b => b.x))).toBeLessThan(4);
  });

  it('кот съедает блок над дыркой', () => {
    const battle = enter('keeper', { souvenirs: ['cat'] });
    fillField(battle.field, ['.#........', '#.########'], LOOKS);
    feedLegendCat();
    finish(battle);
    expect(blockAt(battle.field, 1, battle.field.height - 2)).toBeNull();
    expect(cat.fish).toBe(8);
  });

  it('часы возвращают поле, здоровье и фигуру; ресурсы потрачены', () => {
    const battle = enter('keeper', { souvenirs: ['rewind'] });
    fillField(battle.field, ['#########.'], LOOKS);
    applyLegendTool('rewind'); // отматывать ещё нечего
    const t = battle.flyer!.t;
    legend.battle!.perks!.moveStarted(battle);
    const before = { field: drawnField(battle.field), hp: battle.hp, moves: battle.moves, lines: game.lines };
    put(battle, PIECE.I, 8, battle.field.height - 4, UPRIGHT);
    expect(battle.hp).toBeLessThan(before.hp);
    use(battle, 'rewind');
    expect({
      field: drawnField(battle.field),
      hp: battle.hp,
      moves: battle.moves,
      lines: game.lines,
    }).toEqual(before);
    expect([battle.flyer!.t, run.isRewound]).toEqual([t, true]);
    expect(tools.stock.S).toBeLessThan(99);
  });
});

describe('свои правила боссов', () => {
  it('Архитектор: кирка сносит опору, и то, что на ней стояло, падает', () => {
    const battle = enter('architect', { souvenirs: ['pick'] });
    const [x, y] = battle.deck[1] as Point;
    battle.field.blocks[y][x] = null;
    Object.assign(battle.flyer!, launch(battle.field, PIECE.O, RED, 500, 'down'), { x: x - 1, y: 0 });
    use(battle, 'pick');
    expect([battle.deck, battle.field.ledges.size]).toEqual([[], 0]);
  });

  it('Пожиратель: динамит в пасти это угощение', () => {
    const battle = enter('eater', { souvenirs: ['tnt'] });
    applyLegendTool('tnt');
    const { body } = battle;
    Object.assign(battle.flyer!, { x: body.x + 1, y: 0 });
    expect(battle.order).not.toBeNull();
    press(battle, 'drop');
    finish(battle);
    expect([battle.maxHp - battle.hp, battle.order]).toEqual([40, null]);
  });

  it('Пожиратель: вода метки ловушки не закрывает', () => {
    const battle = enter('eater', { souvenirs: ['bucket'], cards: { bottom: 2 } });
    const marks = trapMarks(battle.field, battle.body).filter(mark => !mark.isShut);
    for (const { cell } of marks) {
      const [x, y] = cell;
      if (y > 2 && !isBody(battle.field, x, y - 1))
        battle.field.blocks[y - 1][x] = { look: 'junk', piece: -1 };
    }
    use(battle, 'bucket');
    for (const { cell } of marks) expect(blockAt(battle.field, ...cell)).toBeNull();
  });

  it('Сингулярность: последнюю клетку контура вода не закрывает', () => {
    const battle = enter('singularity', { souvenirs: ['bucket'] });
    const shell = shellCells(battle.core),
      [x, y] = shell[1]; // над верхней гранью
    for (const [i, j] of shell) battle.field.blocks[j][i] = { look: 'junk', piece: -1 };
    battle.field.blocks[y][x] = null;
    battle.field.blocks[y - 1][x] = { look: 'junk', piece: -1 };
    use(battle, 'bucket');
    expect(blockAt(battle.field, x, y)).toBeNull();
    expect(battle.hp).toBe(battle.maxHp);
  });

  it('Близнецы: сувенир закрыл глаз, и фигура выходит заново к оставшемуся', () => {
    const battle = enter('twins', { souvenirs: ['cart'] });
    const { eyes, field } = battle;
    battle.hp -= eyes.down.hp - 5;
    eyes.down.hp = 5;
    press(battle, 'down');
    fillField(field, ['###.......'], LOOKS);
    const { id } = battle.flyer!;
    use(battle, 'cart');
    expect([eyes.down.hp, battle.phase, battle.flyer!.id, battle.flyer!.dir]).toEqual([0, 2, id, 'up']);
    expect(eyes.up.hp).toBe(battle.hp);
  });

  it('Магнитуда: своя кирка с сувениром бьёт квадратом', () => {
    const battle = enter('magnitude', { souvenirs: ['pick'] });
    fillField(battle.field, ['##########', '#########.'], LOOKS);
    const picks = battle.pickaxes;
    press(battle, 'power');
    finish(battle);
    expect(battle.pickaxes).toBe(picks - 1);
    expect(blocksWhere(battle.field, () => true).length).toBeLessThanOrEqual(19 - 5);
  });
});
