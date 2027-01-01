// Легендарные боссы в забеге: этажи после Короля в рогалике и «Подъёме».
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LegendKey } from '../src/domain/types';
import { keys } from '../src/domain/common/utils';
import { CLIMB_RULES } from '../src/domain/config/modes/climb-steps';
import { SHARDS } from '../src/domain/config/modes/climb-workshop';
import { LEGEND_INTRO_MS } from '../src/domain/config/modes/legend-match';
import { RUN_BOSS_HP, RUN_LEGEND_HP_SHARE, RUN_SPEED } from '../src/domain/config/modes/rogue-floors';
import { SHOP_PRICES } from '../src/domain/config/modes/rogue-shop-prices';
import { BOSS_ORDER } from '../src/domain/content/bosses';
import { hit } from '../src/domain/arena/battle';
import { createBattle, lose, slam } from '../src/domain/arena/legend';
import { stage, storage } from '../src/domain/ports/ports';
import { boss, choice, climb, game, legend, run, tools, upgrader } from '../src/domain/state/state';
import { priceFloor, runFloors } from '../src/domain/rules/run-floors';
import { skipLegendIntro } from '../src/domain/mechanics/legends/legend-control';
import { LEGENDS, LEGEND_ORDER } from '../src/domain/mechanics/legends/legend-list';
import { createRunPerks } from '../src/domain/mechanics/legends/run-perks';
import { openRunLegend, tickLegend } from '../src/domain/mechanics/legends/legend-match';
import { togglePause } from '../src/domain/mechanics/match/match';
import { pickChoice, skipChoice } from '../src/domain/mechanics/rewards/choice';
import { leaveUpgrader } from '../src/domain/mechanics/rewards/upgrader';
import { runBest } from '../src/domain/mechanics/run/run-best';
import { finishRunBoss } from '../src/domain/mechanics/run/run-boss';
import { finishRun } from '../src/domain/mechanics/run/run-end';
import { savedRun } from '../src/domain/mechanics/run/run-save';
import { settle } from './arena-helpers';
import { startMatch } from './helpers';

const saved: Record<string, string> = {};
beforeEach(() => {
  for (const key of Object.keys(saved)) delete saved[key];
  startMatch('rogue');
  vi.mocked(storage.load).mockImplementation(key => saved[key] ?? null);
  vi.mocked(storage.save).mockImplementation((key, value) => void (saved[key] = value));
  run.lives = 2;
});

const FRAME_MS = 50;
function waitFor(isDone: () => boolean) {
  for (let i = 0; i < 2000 && !isDone(); i++) tickLegend(FRAME_MS);
  expect(isDone()).toBe(true);
}
const closeBanner = () => vi.mocked(stage.play).mock.lastCall![1]!();
const names = () => choice.open?.options.map(o => o.name);

// Король повержен, добычу пропустили
function beatKing() {
  Object.assign(run, { floor: run.bosses.length });
  Object.assign(boss, { key: 'king' });
  finishRunBoss();
  while (choice.open?.title !== undefined) skipOrPick();
}
const skipOrPick = () => (choice.open!.skip ? skipChoice() : pickChoice(0));

// от плашки этажа до начала боя
function enterFight(door = 0) {
  closeBanner();
  expect(choice.open?.title).toBe('Выбери причмочку');
  skipChoice();
  expect(names()).toEqual(['Лавка', 'UPGRADER']);
  pickChoice(door);
  if (door) leaveUpgrader();
  else skipChoice();
  openRunLegend();
  skipLegendIntro();
}
function beat() {
  hit(legend.battle!, legend.battle!.hp, 'test');
  waitFor(() => legend.key === null);
}

describe('этажи после Короля', () => {
  it('две разные легенды, потом Сингулярность, и забег пройден', () => {
    beatKing();
    expect(run.floor).toBe(7);
    expect(new Set(run.legends).size).toBe(3);
    expect(run.legends[2]).toBe('singularity');
    for (const [i, key] of run.legends.entries()) {
      enterFight(i % 2);
      expect([game.state, run.phase, legend.key]).toEqual(['idle', 'boss', key]);
      beat();
      if (i === 2) break;
      expect(choice.open?.title).toBe('Добыча с босса');
      skipChoice();
      if (choice.open?.title === 'Прокачай сувенир') pickChoice(0);
      expect(run.floor).toBe(8 + i);
    }
    expect([game.state, run.floor]).toEqual(['over', 9]);
    expect(runBest().isWon).toBe(true);
    expect(saved['legend-wins']).toBeUndefined();
  });

  it('за легенду один свой сувенир становится сильнее', () => {
    beatKing();
    Object.assign(run, { souvenirs: ['bucket'], cards: {}, relics: [] });
    enterFight();
    beat();
    skipChoice();
    expect(choice.open?.title).toBe('Прокачай сувенир');
    expect([...names()!].sort()).toEqual(['Второе дно', 'Кипяток', 'Ржавый кран']);
    pickChoice(0);
    expect([Object.keys(run.cards).length, run.floor]).toEqual([1, 8]);
  });

  it('цены остаются как на шестом этаже, огнива нет', () => {
    beatKing();
    closeBanner();
    skipChoice();
    pickChoice(0);
    expect(names()).not.toContain('Огниво');
    expect(choice.open!.options.find(o => o.name === 'Сердце')!.price).toBe(SHOP_PRICES.heart * 6);
    tools.stock = { S: 99, I: 0, Y: 0 };
    pickChoice(names()!.indexOf('Сердце'));
    expect([run.lives, choice.open?.title, upgrader.open]).toEqual([3, 'Лавка', null]);
  });
});

describe('«Подъём»', () => {
  beforeEach(() => {
    Object.assign(climb, { shards: 0, open: 1, step: 1, best: 0, levels: {} });
    startMatch('climb');
  });

  it('этажи обычных боссов: все по возрастанию силы, последний Король, у каждого свои числа', () => {
    expect([run.bosses, runFloors()]).toEqual([BOSS_ORDER, 13]);
    expect([RUN_BOSS_HP.gentle.length, RUN_SPEED.length]).toEqual([BOSS_ORDER.length, BOSS_ORDER.length]);
  });

  it('после Короля все легенды по разу, Сингулярность последняя, победа открывает ступень', () => {
    beatKing();
    expect(run.floor).toBe(8);
    expect([...run.legends].sort()).toEqual([...LEGEND_ORDER].sort());
    expect(run.legends.at(-1)).toBe('singularity');
    for (const [i, key] of run.legends.entries()) {
      expect(run.floor).toBe(8 + i);
      expect(savedRun('climb')?.run).toMatchObject({ floor: 8 + i, legends: run.legends });
      enterFight();
      const hp = Math.round(LEGENDS[key].hp * (RUN_LEGEND_HP_SHARE.climb * CLIMB_RULES.boss.hp));
      expect([legend.key, legend.battle!.maxHp]).toEqual([key, hp]);
      const before = climb.shards;
      beat();
      expect(climb.shards - before).toBe(SHARDS.legend + (key === 'singularity' ? SHARDS.win : 0));
      if (key !== 'singularity') skipChoice();
    }
    expect([game.state, run.floor]).toEqual(['over', 13]);
    expect(climb).toMatchObject({ open: 2, best: 1 });
    expect(savedRun('climb')).toBeNull();
  });

  it('поражение от легенды: осколков за неё нет, ступень закрыта', () => {
    beatKing();
    enterFight();
    const before = climb.shards;
    run.lives = 1;
    waitFor(() => legend.battle!.stage === 'flight');
    lose(legend.battle!);
    waitFor(() => legend.key === null);
    expect([game.state, climb.shards, climb.open]).toEqual(['over', before, 1]);
  });

  it('цены растут до Короля, дальше стоят', () => {
    run.floor = 7;
    expect(priceFloor()).toBe(7);
    run.floor = 13;
    expect(priceFloor()).toBe(7);
  });
});

describe('сердца', () => {
  it('потерял сердце: поле чистое, здоровье босса прежнее; сердец нет: забег окончен', () => {
    beatKing();
    enterFight();
    const battle = legend.battle!;
    waitFor(() => battle.stage === 'flight');
    hit(battle, 30, 'test');
    const { hp } = battle;
    lose(battle);
    expect([run.lives, battle.status, battle.hp]).toEqual([1, 'play', hp]);
    expect(battle.field.blocks.flat().some(Boolean)).toBe(false);
    lose(battle);
    expect(battle.status).toBe('lost');
    waitFor(() => legend.key === null);
    expect([game.state, run.lives, runBest()]).toEqual(['over', 0, { isWon: false, floor: 7 }]);
  });

  it.each(LEGEND_ORDER)('%s: за одно поражение уходит одно сердце, и бой идёт дальше', key => {
    const logic = LEGENDS[key],
      spentAt: number[] = [];
    legend.logic = logic;
    const battle = createBattle(logic, 1, {
      ...createRunPerks(logic),
      spendHeart() {
        spentAt.push(battle.moves);
        return spentAt.length < 5;
      },
    });
    // роняем всё подряд не глядя
    for (let i = 0; i < 3000 && battle.status === 'play'; i++) {
      settle(logic, battle);
      if (battle.flyer) slam(logic, battle);
    }
    expect(battle.status).not.toBe('play');
    const pauses = spentAt.slice(1).map((at, i) => at - spentAt[i]);
    expect(Math.min(...pauses)).toBeGreaterThan(3);
  });
});

describe('здоровье', () => {
  const fight = (key: LegendKey) => {
    Object.assign(run, { legends: [key], floor: 7 });
    Object.assign(legend, { key, battle: null, isRun: true });
    openRunLegend();
    return legend.battle!;
  };

  it.each(keys(LEGEND_INTRO_MS))('%s: умножается на сложность, вместе с частями', key => {
    run.level = 'normal';
    const hp = LEGENDS[key].hp * RUN_LEGEND_HP_SHARE.rogue;
    expect(fight(key).maxHp).toBe(Math.round(hp));
    run.level = 'hard';
    const battle = fight(key);
    expect([battle.hp, battle.maxHp]).toEqual([Math.round(hp * 1.5), Math.round(hp * 1.5)]);
    if ('eyes' in battle) {
      const eyes = Object.values(battle.eyes as Record<string, { hp: number }>);
      expect(eyes.reduce((sum, eye) => sum + eye.hp, 0)).toBe(battle.hp);
    }
  });
});

it('пауза до загрузки босса не запирает забег', () => {
  beatKing();
  closeBanner();
  skipChoice();
  pickChoice(0);
  skipChoice();
  expect([legend.key, legend.battle]).toEqual([run.legends[0], null]);
  togglePause();
  expect(legend.isPaused).toBe(false);
});

describe('лучший этаж', () => {
  it.each([
    ['0', false, 0],
    ['4', false, 4],
    ['6', false, 6],
  ])('старая запись %s читается как была', (value, isWon, floor) => {
    saved['run-best'] = value;
    expect(runBest()).toEqual({ isWon, floor });
  });

  it('старая победа остаётся победой, новый этаж 7 с ней не путается', () => {
    saved['run-best'] = '7';
    expect(runBest().isWon).toBe(true);
    delete saved['run-best'];
    run.floor = 7;
    finishRun(false);
    expect(runBest()).toEqual({ isWon: false, floor: 7 });
    run.floor = 9;
    finishRun(false);
    expect(runBest()).toEqual({ isWon: false, floor: 9 });
    finishRun(true);
    expect(runBest().isWon).toBe(true);
    run.floor = 2;
    finishRun(false);
    expect(runBest().isWon).toBe(true);
  });
});
