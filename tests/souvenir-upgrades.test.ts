// Прокачка сувениров: каждая причмочка в деле, колода и сон без сувенира.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SouvenirId } from '../src/domain/types';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import { keys } from '../src/domain/common/utils';
import { COLORS } from '../src/domain/config/shared/piece-shapes';
import { RELICS, SOUVENIRS, UPGRADES } from '../src/domain/content/cards';
import { stage } from '../src/domain/ports/ports';
import { boss, cat, choice, climb, game, run, tools } from '../src/domain/state/state';
import { hasRelic, perk, toolCost } from '../src/domain/rules/perks';
import { tntPiece } from '../src/domain/engine/pieces';
import { damageBoss } from '../src/domain/mechanics/bosses/boss';
import { feedCat } from '../src/domain/mechanics/field/cat';
import { performAction } from '../src/domain/mechanics/match/actions';
import { freeRelics, offerCards, openUpgrades } from '../src/domain/mechanics/rewards/rewards';
import { loseSouvenir, takeSouvenir } from '../src/domain/mechanics/rewards/souvenirs';
import { startRoom } from '../src/domain/mechanics/run/rooms';
import { startRunBoss } from '../src/domain/mechanics/run/run-boss';
import { explodeTnt } from '../src/domain/mechanics/tools/bonuses';
import { confirmAim, moveAim } from '../src/domain/mechanics/tools/tools';
import { filledCells, setField, startMatch } from './helpers';

const HP = 1000;
const lost = () => HP - boss.hp;
const ofSouvenir = (id: SouvenirId) => [
  ...keys(UPGRADES).filter(card => UPGRADES[card].souvenir === id),
  ...keys(RELICS).filter(card => RELICS[card].souvenir === id),
];

// бой с боссом забега, показы на поле заканчиваются сразу
function fight(id: SouvenirId) {
  takeSouvenir(id);
  startRunBoss();
  Object.assign(boss, { hp: HP, maxHp: HP, notches: [], dying: false });
  vi.mocked(stage.play).mockImplementation((_cue, next?: () => void) => next?.());
  Object.assign(tools.stock, { S: 9, I: 9, Y: 9 });
}

beforeEach(() => {
  Object.assign(climb, { step: 1, levels: {} });
  startMatch('rogue');
  vi.mocked(stage.play).mockReset();
});

describe('колода', () => {
  it('у каждого сувенира три причмочки, и без него ни одна не выпадает', () => {
    const offered = () => new Set<string>([...openUpgrades(), ...freeRelics()]);
    for (const id of keys(SOUVENIRS)) {
      const cards = ofSouvenir(id);
      expect(cards).toHaveLength(3);
      run.souvenirs = keys(SOUVENIRS).filter(other => other !== id);
      expect(cards.filter(card => offered().has(card))).toEqual([]);
      run.souvenirs = [id];
      expect(cards.filter(card => !offered().has(card))).toEqual([]);
    }
  });

  // сколько карточек на выбор про сувениры
  const aboutSouvenirs = () => {
    offerCards('Выбери причмочку', () => {});
    const names = Object.values(SOUVENIRS).map(s => s.name);
    return choice.open!.options.filter(o => names.includes(o.kind!)).length;
  };

  it('из трёх карточек одна про свой сувенир, и после замены тоже', () => {
    run.souvenirs = ['tnt', 'pick', 'bucket'];
    for (let seed = 1; seed <= 30; seed++) {
      setRandomSource(seededRandom(seed));
      expect([aboutSouvenirs(), choice.open!.options.length]).toEqual([1, 3]);
    }
  });

  it('всё прокачано или сувениров нет: все карточки общие', () => {
    expect(aboutSouvenirs()).toBe(0);
    run.souvenirs = ['tnt'];
    run.cards = { powder: 2, wick: 2 };
    expect([aboutSouvenirs(), choice.open!.options.length]).toEqual([0, 3]);
  });

  it('сувенир проигран: его причмочки спят, вернулся: снова работают', () => {
    takeSouvenir('tnt');
    Object.assign(run, { cards: { powder: 2, temper: 1 }, relics: ['shrapnel'] });
    loseSouvenir('tnt');
    expect([perk('powder'), perk('temper'), hasRelic('shrapnel')]).toEqual([0, 1, false]);
    expect(run.cards.powder).toBe(2);
    takeSouvenir('tnt');
    expect([perk('powder'), hasRelic('shrapnel')]).toEqual([2, true]);
  });
});

describe('дешевле', () => {
  it.each([
    ['tnt', 'powder', { Y: 1 }],
    ['pick', 'handle', { I: 1, S: 2 }],
    ['bucket', 'tap', { I: 1 }],
    ['cart', 'grease', { I: 1, Y: 2 }],
    ['magnet', 'fridge', { I: 1 }],
    ['rewind', 'spring', { S: 1 }],
  ] as const)('%s', (tool, id, cost) => {
    takeSouvenir(tool);
    run.cards = { [id]: 2 };
    expect(toolCost(tool)).toEqual(cost);
  });

  it('«Петля»: первая отмотка в комнате даром, кузня от неё не сдвигается', () => {
    fight('rewind');
    run.relics = ['loop'];
    performAction('drop');
    performAction('drop');
    performAction('rewind');
    expect([tools.stock.S, run.crafted]).toEqual([9, 0]);
    performAction('rewind');
    expect([tools.stock.S, run.crafted]).toEqual([6, 1]);
    startRoom('rows');
    expect(toolCost('rewind')).toEqual({});
  });
});

describe('сильнее и больше', () => {
  it('динамит: «Злой фитиль» прибавляет урон', () => {
    fight('tnt');
    const blast = () => {
      boss.hp = HP;
      setField('...####...', '...####...');
      game.piece = tntPiece(4, 17);
      explodeTnt();
      return lost();
    };
    expect(blast()).toBe(15); // 6 клеток по 2,5
    run.cards = { wick: 2 };
    expect(blast()).toBe(27);
  });

  it('кирка: «Заточка» бьёт босса, «Отбойник» ломает 3×5', () => {
    fight('pick');
    const column = Array<string>(5).fill('..#####...');
    const hit = () => {
      boss.hp = HP;
      setField(...column);
      performAction('pick');
      moveAim(4 - tools.aim!.x, 17 - tools.aim!.y);
      confirmAim();
      return [25 - filledCells(), lost()];
    };
    expect(hit()).toEqual([9, 0]);
    Object.assign(run, { cards: { sharp: 2 }, relics: ['drill'] });
    Object.assign(tools.stock, { S: 9, I: 9 });
    expect(hit()).toEqual([15, 45]);
  });

  it('ведро: «Второе дно» заливает больше, «Кипяток» бьёт за каждую пустоту', () => {
    fight('bucket');
    run.cards = { bottom: 2, boil: 2 };
    setField('######....', '..........', '.#........', '..........');
    performAction('bucket');
    expect(game.grid.flat().filter(c => c === 'water')).toHaveLength(11);
    expect(lost()).toBe(44);
  });

  it('кот: «Когти» бьют за съеденный блок', () => {
    fight('cat');
    run.cards = { claws: 2 };
    setField('##........');
    cat.fish = 1;
    feedCat();
    expect([filledCells(), lost()]).toEqual([1, 6]);
  });

  it('вагонетка: «Длинный состав» сносит три ряда, «Полный вагон» удваивает урон', () => {
    fight('cart');
    Object.assign(run, { cards: { cargo: 2 }, relics: ['train'] });
    setField(...Array<string>(4).fill('##........'));
    performAction('cart');
    expect([filledCells(), lost()]).toEqual([2, 48]);
  });

  it('магнит: «Два полюса» стягивают два цвета, «Статика» бьёт за каждый блок', () => {
    fight('magnet');
    Object.assign(run, { cards: { spark: 2 }, relics: ['poles'] });
    setField();
    const [a, b] = COLORS;
    game.grid[19] = [a, null, a, null, a, null, b, null, b, null];
    const colors = game.grid[19].filter(Boolean);
    performAction('magnet');
    expect(filledCells()).toBe(colors.length);
    expect(lost()).toBe(10);
  });

  it('часы: «Дежавю» усиливает только фигуру после отмотки', () => {
    fight('rewind');
    run.cards = { dejavu: 2 };
    performAction('drop');
    performAction('rewind');
    damageBoss(10);
    expect(lost()).toBe(16);
    performAction('drop');
    boss.hp = HP;
    damageBoss(10);
    expect(lost()).toBe(10);
  });
});
