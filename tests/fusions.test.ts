// Крафт редких причмочек: рецепты, места, награда за босса и добавка каждого сплава.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FusionId, RelicId } from '../src/domain/types';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import { keys } from '../src/domain/common/utils';
import { COLORS, PIECE } from '../src/domain/config/shared/piece-shapes';
import { FURY } from '../src/domain/config/modes/rogue-fury';
import { RELICS } from '../src/domain/content/cards';
import { FUSIONS } from '../src/domain/content/fusions';
import { stage, storage } from '../src/domain/ports/ports';
import { boss, cat, choice, game, progress, run, tools } from '../src/domain/state/state';
import { fusionWith, hasFusion, readyFusions, takenSlots } from '../src/domain/rules/fusions';
import { hasRelic, relicLimit } from '../src/domain/rules/perks';
import { stakeable } from '../src/domain/rules/upgrader';
import { mechanics } from '../src/domain/mechanics/match/hooks';
import { loadProgress } from '../src/domain/mechanics/match/achievements';
import { scoreMove } from '../src/domain/mechanics/match/moves';
import { pickChoice } from '../src/domain/mechanics/rewards/choice';
import { fuse } from '../src/domain/mechanics/rewards/fusions';
import { freeRelics, offerRelics, takeRelic } from '../src/domain/mechanics/rewards/rewards';
import { spendLife } from '../src/domain/mechanics/run/run-end';
import { savedRun, saveRun, unpackRun } from '../src/domain/mechanics/run/run-save';
import { startRunBoss } from '../src/domain/mechanics/run/run-boss';
import { tntDamage } from '../src/domain/mechanics/tools/bonuses';
import { payFor } from '../src/domain/mechanics/tools/stock';
import { startMatch } from './helpers';

const saved: Record<string, string> = {};
const names = () => choice.open!.options.map(o => o.name);
const next = vi.fn();
const pick = (name: string) => pickChoice(names().indexOf(name));

// обе части на руках, сплав собран
function craft(id: FusionId) {
  run.relics.push(...FUSIONS[id].parts);
  fuse(id);
}

beforeEach(() => {
  for (const key of Object.keys(saved)) delete saved[key];
  vi.mocked(storage.load).mockImplementation(key => saved[key] ?? null);
  vi.mocked(storage.save).mockImplementation((key, value) => void (saved[key] = value));
  startMatch('rogue');
  Object.assign(run, { souvenirs: ['tnt', 'cat'], relics: [], fusions: [], cards: {}, lives: 3 });
  progress.fusions = [];
  next.mockClear();
  setRandomSource(seededRandom(1));
});

describe('рецепты', () => {
  it('каждая причмочка только в одном рецепте', () => {
    const parts = keys(FUSIONS).flatMap(id => FUSIONS[id].parts);
    expect(new Set(parts).size).toBe(parts.length);
  });

  it('одной части мало, и спящая не годится', () => {
    run.relics = ['shrapnel'];
    expect(readyFusions()).toEqual([]);
    run.relics = ['shrapnel', 'spread'];
    expect(readyFusions()).toEqual(['paintBomb']);
    run.souvenirs = ['cat'];
    expect(readyFusions()).toEqual([]);
  });
});

describe('награда за босса', () => {
  it('сплав лежит рядом с редкими, обе части внутри работают и занимают одно место', () => {
    run.relics = ['palette', 'twins'];
    offerRelics('Добыча', next, '', true);
    expect(choice.open!.options).toHaveLength(4);
    expect(choice.open!.options[3]).toMatchObject({
      name: 'Неон',
      note: 'Внутри: Бедная палитра и Двойная радуга',
    });
    pick('Неон');
    expect(next).toHaveBeenCalledOnce();
    expect([takenSlots(), hasFusion('neon'), hasRelic('palette'), hasRelic('twins')]).toEqual([
      1,
      true,
      true,
      true,
    ]);
    expect(readyFusions()).toEqual([]);
    for (let i = 0; i < 50; i++) expect(freeRelics()).not.toContain('twins');
  });

  it('в сундуке сплава нет', () => {
    run.relics = ['palette', 'twins'];
    offerRelics('Сундук', next);
    expect(names()).not.toContain('Неон');
  });

  it('вторая часть попадается чаще и подписана', () => {
    const rate = () => {
      let found = 0;
      for (let i = 0; i < 400; i++) {
        offerRelics('Добыча', next);
        found += +names().includes(RELICS.twins.name);
      }
      return found / 400;
    };
    const before = rate();
    run.relics = ['palette'];
    expect(rate()).toBeGreaterThan(before + 0.2);
    while (!names().includes(RELICS.twins.name)) offerRelics('Добыча', next);
    const option = choice.open!.options.find(o => o.name === RELICS.twins.name)!;
    expect(option.note).toBe('Сольётся с причмочкой «Бедная палитра»');
  });
});

describe('места', () => {
  const OTHERS: RelicId[] = ['spinner', 'umbrella', 'secondHand', 'sack'];

  it('сплав освобождает место под новую', () => {
    craft('neon');
    run.relics.push(...OTHERS.slice(0, 3));
    expect([run.relics.length, takenSlots()]).toEqual([relicLimit(), relicLimit() - 1]);
    takeRelic('runup', next);
    expect(next).toHaveBeenCalledOnce();
    expect(takenSlots()).toBe(relicLimit());
  });

  it('мест нет: сплав выбрасывается целиком, его части отдельно не предлагают', () => {
    craft('neon');
    run.relics.push(...OTHERS.slice(0, 3), 'runup');
    takeRelic('forge', next);
    expect(names()).toContain('Неон');
    expect(names()).not.toContain('Двойная радуга');
    pick('Неон');
    expect(run.fusions).toEqual([]);
    expect(run.relics).toEqual([...OTHERS.slice(0, 3), 'runup', 'forge']);
  });

  it('в UPGRADER части сплава не поставить', () => {
    craft('neon');
    run.relics.push('spinner');
    expect(stakeable().filter(s => s.kind === 'relic')).toEqual([{ kind: 'relic', id: 'spinner' }]);
    expect(fusionWith('twins')).toBe('neon');
  });
});

describe('что добавляет сплав', () => {
  const drop = (t: number, cleared: number) => {
    game.piece.t = t;
    scoreMove(false, cleared);
    return game.combo;
  };

  it('«Краскобомба»: ещё и за блоки тех же цветов на поле', () => {
    expect(tntDamage(4, 10)).toBe(10);
    craft('paintBomb');
    expect(tntDamage(4, 10)).toBe(18);
    startRunBoss();
    Object.assign(boss, { hp: 1000, maxHp: 1000 });
    vi.mocked(stage.play).mockImplementation((_cue, then?: () => void) => then?.());
    const [red, blue] = COLORS;
    game.grid = game.grid.map(row => row.map(() => null));
    game.grid[19][0] = red; // его взорвёт
    game.grid[19][9] = red; // краска достанет, блок останется
    game.grid[18][9] = blue;
    Object.assign(game.piece, { x: 0, y: 18, tnt: true });
    run.relics = run.relics.filter(id => id !== 'spread');
    mechanics.tntLanded();
    expect(1000 - boss.hp).toBe(Math.round(2.5 + 0.8));
    expect(game.grid[19][9]).toBe(red);
  });

  it('«Палочный экспресс»: палка прибавляет к комбо и не сбивает его', () => {
    craft('express');
    expect([drop(PIECE.T, 1), drop(PIECE.I, 0), drop(PIECE.I, 1), drop(PIECE.T, 0)]).toEqual([1, 2, 4, 0]);
    run.fusions = [];
    expect([drop(PIECE.T, 1), drop(PIECE.I, 0)]).toEqual([1, 0]);
  });

  it('«Неон»: радуга бьёт в полтора раза сильнее', () => {
    startRunBoss();
    Object.assign(boss, { hp: 1000, maxHp: 1000 });
    mechanics.rainbowBurned(20);
    craft('neon');
    mechanics.rainbowBurned(20);
    expect(boss.hp).toBe(1000 - 30 - 45);
  });

  it('«Последняя капля»: потерял сердце, и ярость полная', () => {
    craft('lastDrop');
    run.fury = 10;
    spendLife();
    expect(run.fury).toBe(FURY.full);
  });

  it('«Кот-кузнец»: рыба за каждый бесплатный предмет', () => {
    craft('smith');
    Object.assign(tools.stock, { S: 30, I: 30, Y: 30 });
    Object.assign(run, { crafted: 0 });
    cat.fish = 0;
    for (let i = 0; i < 6; i++) payFor('tnt');
    expect(cat.fish).toBe(2);
  });
});

describe('сохранение', () => {
  it('сплавы переживают загрузку, забег без этого поля тоже продолжается', () => {
    craft('neon');
    saveRun();
    const loaded = savedRun('rogue')!;
    run.fusions = [];
    unpackRun(loaded);
    expect(run.fusions).toEqual(['neon']);

    const old = JSON.parse(saved['run-rogue']);
    delete old.run.fusions;
    saved['run-rogue'] = JSON.stringify(old);
    run.fusions = [];
    unpackRun(savedRun('rogue')!);
    expect(run.fusions).toEqual([]);
  });

  it('рецепт помнится навсегда', () => {
    craft('neon');
    progress.fusions = [];
    loadProgress();
    expect(progress.fusions).toEqual(['neon']);
  });
});
