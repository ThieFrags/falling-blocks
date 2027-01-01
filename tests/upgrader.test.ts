// UPGRADER: шансы, ставки, исход и дверь.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UPGRADER_DOOR } from '../src/domain/config/modes/rogue-upgrader';
import type { Stake, UpgradeTarget } from '../src/domain/types';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import { stage } from '../src/domain/ports/ports';
import { choice, game, run, tools, upgrader } from '../src/domain/state/state';
import { toolKeys } from '../src/domain/rules/perks';
import { canStake, isTargetUseful, stakeable, upgradeChance } from '../src/domain/rules/upgrader';
import { pickChoice } from '../src/domain/mechanics/rewards/choice';
import {
  canUpgrade,
  changePortions,
  closeAttempt,
  leaveUpgrader,
  openUpgrader,
  pickRisk,
  pickTarget,
  startUpgrade,
  stopSpin,
  toggleStake,
} from '../src/domain/mechanics/rewards/upgrader';
import { startRunBoss } from '../src/domain/mechanics/run/run-boss';
import { secondDoor } from '../src/domain/mechanics/run/doors';
import { startMatch } from './helpers';

const card = (id: 'temper' | 'heavy' | 'paint' | 'powder' | 'heart'): UpgradeTarget => ({ kind: 'card', id });
const relic = (
  id: 'runup' | 'stick' | 'sack' | 'umbrella' | 'breath' | 'forge' | 'shrapnel',
): UpgradeTarget => ({
  kind: 'relic',
  id,
});
const souvenir = (id: 'tnt' | 'cat'): Stake => ({ kind: 'souvenir', id });
const roll = (value: number) => setRandomSource(() => value);
const spins = () => vi.mocked(stage.play).mock.calls.filter(([cue]) => cue.kind === 'spin');
const chanceOf = (stakes: Stake[], target: UpgradeTarget) => {
  openUpgrader(startRunBoss);
  stakes.forEach(toggleStake);
  pickTarget(target);
  return Math.round(upgradeChance() * 100);
};
// поставить, крутануть и закрыть итог
function upgrade(isLucky: boolean) {
  roll(isLucky ? 0 : 0.999);
  startUpgrade();
  stopSpin();
  closeAttempt();
}

beforeEach(() => {
  setRandomSource(Math.random);
  startMatch('rogue');
  vi.mocked(stage.play).mockClear();
  Object.assign(run, {
    floor: 2,
    phase: 'done',
    cards: { temper: 1, heavy: 3 },
    relics: ['runup'],
    souvenirs: ['tnt', 'cat'],
  });
  Object.assign(tools.stock, { S: 5, I: 5, Y: 5 });
});

describe('шанс', () => {
  it('по таблице: 70% ценности ставки к ценности цели, не выше 75%', () => {
    expect(chanceOf([card('temper')], card('paint'))).toBe(23); // 23,3
    expect(chanceOf([card('temper')], relic('forge'))).toBe(18); // 17,5
    expect(chanceOf([card('heavy')], relic('forge'))).toBe(52); // 52,5
    expect(chanceOf([card('heavy'), card('temper')], relic('forge'))).toBe(70);
    expect(chanceOf([relic('runup'), card('heavy')], relic('forge'))).toBe(75);
    expect(chanceOf([souvenir('cat')], relic('forge'))).toBe(70);
  });

  it('легендарная дороже: и целью, и в ставке', () => {
    expect(chanceOf([card('heavy')], relic('stick'))).toBe(35);
    run.relics = ['stick'];
    expect(chanceOf([relic('stick')], relic('forge'))).toBe(75);
  });

  it('рычаг риска снижает шанс, потолок тоже', () => {
    chanceOf([relic('runup'), card('heavy')], relic('forge'));
    const shown = (['calm', 'bold', 'allIn'] as const).map(risk => {
      pickRisk(risk);
      return Math.round(upgradeChance() * 1000) / 10;
    });
    expect(shown).toEqual([75, 52.5, 30]);
    expect(upgradeChance('calm')).toBe(0.75); // посмотреть другой режим можно, не выбирая
  });

  it('причмочку можно поставить на неё же: уровни считаются с нуля', () => {
    expect(chanceOf([card('temper')], card('temper'))).toBe(23);
    expect(chanceOf([relic('runup')], card('temper'))).toBe(75); // осталось взять два уровня
  });

  it('две порции ресурсов стоят как обычная причмочка', () => {
    chanceOf([], card('paint'));
    changePortions(1);
    changePortions(1);
    expect(Math.round(upgradeChance() * 100)).toBe(23);
    changePortions(100);
    expect(upgrader.open!.portions).toBe(3); // 15 ресурсов по 4 на втором этаже
    changePortions(-100);
    expect([upgrader.open!.portions, canUpgrade()]).toEqual([0, false]);
  });

  it('цель, которой нужна поставленная вещь, недоступна', () => {
    expect(chanceOf([souvenir('tnt')], card('powder'))).toBe(0);
    expect([isTargetUseful(card('powder')), canUpgrade()]).toEqual([false, false]);
  });
});

describe('попытка', () => {
  it('стрелка встаёт в зелёный сектор только при удаче', () => {
    for (const value of [0, 0.23, 0.24, 0.95]) {
      run.cards = { temper: 1 };
      chanceOf([card('temper')], card('paint'));
      roll(value);
      startUpgrade();
      const { roll: place, chance, isWon } = upgrader.open!.attempt!;
      expect([place, isWon]).toEqual([value, value < chance]);
    }
  });

  it('ставка списана один раз, сколько ни жми', () => {
    chanceOf([card('temper')], relic('stick'));
    changePortions(1);
    roll(0.99);
    startUpgrade();
    startUpgrade();
    toggleStake(card('heavy'));
    expect(run.cards).toEqual({ heavy: 3 });
    expect(Object.values(tools.stock).reduce((a, b) => a + b)).toBe(11);
    expect(spins()).toHaveLength(1);
    stopSpin();
    stopSpin();
    closeAttempt();
    closeAttempt();
    expect(upgrader.open).toMatchObject({
      triesLeft: 0,
      attempt: null,
      stakes: [],
      portions: 0,
    });
    expect(run.relics).toEqual(['runup']);
  });

  it('выигрыш: обычная сразу до последнего уровня, с полки она уходит', () => {
    chanceOf([relic('runup')], card('paint'));
    upgrader.open!.shelf = [card('paint'), relic('forge')];
    upgrade(true);
    expect([run.cards.paint, run.relics]).toEqual([3, []]);
    expect(upgrader.open).toMatchObject({ shelf: [relic('forge')], target: null });
    expect(game.state).toBe('choice');
  });

  it('проигранный динамит больше не сделать, проигранный кот ушёл', () => {
    chanceOf([souvenir('tnt'), souvenir('cat')], relic('stick'));
    upgrade(false);
    expect([run.souvenirs, toolKeys(), run.relics]).toEqual([[], [], ['runup']]);
  });

  it('запуск за визит один, а потом к боссу', () => {
    chanceOf([card('temper')], relic('forge'));
    upgrade(false);
    toggleStake(card('heavy'));
    expect([upgradeChance() > 0, canUpgrade()]).toEqual([true, false]);
    startUpgrade();
    expect([run.cards, spins().length]).toEqual([{ heavy: 3 }, 1]);
    leaveUpgrader();
    expect([upgrader.open, run.phase, game.state]).toEqual([null, 'boss', 'play']);
  });

  it('пока крутится стрелка, уйти нельзя', () => {
    chanceOf([card('temper')], relic('stick'));
    startUpgrade();
    leaveUpgrader();
    expect(run.phase).toBe('done');
  });
});

describe('рычаг риска', () => {
  // в ставке обычная третьего уровня, цель «Золотая кузня»
  const prepare = (risk: 'calm' | 'bold' | 'allIn', shelf: UpgradeTarget[]) => {
    chanceOf([card('heavy')], relic('forge'));
    upgrader.open!.shelf = [relic('forge'), ...shelf];
    pickRisk(risk);
  };

  it('спокойно: только цель', () => {
    prepare('calm', [relic('umbrella')]);
    upgrade(true);
    expect([run.relics, run.cards]).toEqual([['runup', 'forge'], { temper: 1 }]);
  });

  it('рискнуть: ещё один уровень случайной обычной, но не «Запасное сердце»', () => {
    for (let seed = 1; seed <= 40; seed++) {
      Object.assign(run, { cards: { temper: 1, heavy: 3 }, relics: ['runup'] });
      prepare('bold', []);
      setRandomSource(seededRandom(seed));
      startUpgrade();
      const { bonus, isWon } = upgrader.open!.attempt!;
      expect([bonus!.kind, bonus!.id === 'heart']).toEqual(['card', false]);
      stopSpin();
      closeAttempt();
      const levels = Object.values(run.cards).reduce((a, b) => a + b, 0);
      expect(levels).toBe(isWon ? 2 : 1);
    }
  });

  it('ва-банк: ещё одна редкая с полки, с полки она уходит', () => {
    prepare('allIn', [relic('umbrella')]);
    upgrade(true);
    expect(run.relics).toEqual(['runup', 'forge', 'umbrella']);
    expect(upgrader.open!.shelf).toEqual([]);
  });

  it('ва-банк: легендарная и та, чей сувенир сгорел, в бонус не идут', () => {
    chanceOf([card('heavy'), souvenir('tnt')], relic('umbrella'));
    upgrader.open!.shelf = [relic('umbrella'), relic('stick'), relic('shrapnel')];
    pickRisk('allIn');
    roll(0);
    startUpgrade();
    expect(upgrader.open!.attempt!.bonus!.kind).toBe('card');
  });

  it('при неудаче ставка сгорает в любом режиме, бонуса нет', () => {
    for (const risk of ['calm', 'bold', 'allIn'] as const) {
      Object.assign(run, { cards: { temper: 1, heavy: 3 }, relics: ['runup'] });
      prepare(risk, [relic('umbrella')]);
      upgrade(false);
      expect([run.cards, run.relics]).toEqual([{ temper: 1 }, ['runup']]);
    }
  });

  it('исход и бонус решены при запуске: рычаг и пропуск их не меняют', () => {
    prepare('allIn', [relic('umbrella')]);
    roll(0);
    startUpgrade();
    const { bonus, chance } = upgrader.open!.attempt!;
    roll(0.999);
    pickRisk('calm');
    stopSpin();
    expect(upgrader.open).toMatchObject({ risk: 'allIn', attempt: { isWon: true, bonus, chance } });
  });

  it('две редкие, а место одно: сначала выбрать, что выбросить', () => {
    run.relics = ['runup', 'umbrella', 'palette', 'spinner'];
    prepare('allIn', [relic('breath')]);
    upgrade(true);
    expect(choice.open!.title).toBe('Мест нет. Что выбросить?');
    pickChoice(0);
    expect(run.relics).toEqual(['umbrella', 'palette', 'spinner', 'forge', 'breath']);
    expect([game.state, upgrader.open!.triesLeft]).toEqual(['choice', 0]);
  });
});

describe('что можно ставить', () => {
  it('не «Запасное сердце» и не потраченное «Второе дыхание»', () => {
    Object.assign(run, {
      cards: { heart: 1, temper: 1 },
      relics: ['breath'],
      breathUsed: true,
      souvenirs: [],
    });
    expect(stakeable()).toEqual([card('temper')]);
    run.breathUsed = false;
    expect(stakeable()).toContainEqual(relic('breath'));
  });

  it('мешок только вместе с редкими, которые без него не поместятся', () => {
    run.relics = ['sack', 'runup', 'stick', 'umbrella', 'forge', 'palette', 'spinner'];
    openUpgrader(startRunBoss);
    expect(canStake(relic('sack'))).toBe(false);
    toggleStake(relic('runup'));
    expect(canStake(relic('sack'))).toBe(true);
    toggleStake(relic('sack'));
    toggleStake(relic('runup')); // забрал обратно: мешок вернулся следом
    expect(upgrader.open!.stakes).toEqual([]);
  });

  it('для редкой нет места: сначала выбрать, что выбросить, потом снова машина', () => {
    run.relics = ['runup', 'umbrella', 'forge', 'palette', 'spinner'];
    chanceOf([card('heavy')], relic('stick'));
    upgrade(true);
    expect([upgrader.open, choice.open!.title]).toEqual([null, 'Мест нет. Что выбросить?']);
    pickChoice(0);
    expect(run.relics).toEqual(['umbrella', 'forge', 'palette', 'spinner', 'stick']);
    expect([choice.open, game.state, upgrader.open!.triesLeft]).toEqual([null, 'choice', 0]);
  });
});

describe('дверь', () => {
  const doors = (floor: number, value: number) => {
    Object.assign(run, { floor, shopDry: 0, type: 'rows' });
    roll(value);
    return secondDoor('dig');
  };
  it('со второго этажа, рядом с лавкой', () => {
    run.sawUpgrader = true;
    expect(doors(1, 0.4)).not.toBe('upgrader');
    expect(doors(UPGRADER_DOOR.fromFloor, 0.4)).toBe('upgrader');
    expect(doors(2, 0.1)).toBe('shop');
    expect(doors(2, 0.6)).not.toBe('upgrader');
  });

  it('к пятому этажу машину предложат точно, но обязательная лавка важнее', () => {
    expect(doors(UPGRADER_DOOR.sureByFloor, 0.99)).toBe('upgrader');
    run.shopDry = 9;
    expect(secondDoor('dig')).toBe('shop');
  });
});
