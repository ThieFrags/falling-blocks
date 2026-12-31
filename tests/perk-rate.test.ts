// Как часто забег даёт причмочки: одна за этаж, за второй комнатой припасы или передышка.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RUN_FLOORS } from '../src/domain/config/modes/rogue-floors';
import { HEAL_ROWS, REWARD_CHOICE, SUPPLIES } from '../src/domain/config/modes/rogue-rewards';
import { TRIVIA } from '../src/domain/config/modes/rogue-rooms';
import { ACHIEVEMENTS } from '../src/domain/content/achievements';
import { keys } from '../src/domain/common/utils';
import type { Cue } from '../src/domain/ports/ports';
import { stage } from '../src/domain/ports/ports';
import { choice, climb, game, progress, quiz, run } from '../src/domain/state/state';
import { spawnPiece } from '../src/domain/engine/lock';
import { reply } from '../src/domain/mechanics/questions/answers';
import { cardsOnChoice, freeRelics } from '../src/domain/mechanics/rewards/rewards';
import { shopPrice } from '../src/domain/mechanics/rewards/shop';
import { openDoors } from '../src/domain/mechanics/run/doors';
import { finishRoom } from '../src/domain/mechanics/run/run';
import { startRoom } from '../src/domain/mechanics/run/rooms';
import { openTrivia } from '../src/domain/mechanics/run/trivia';
import { stockTotal } from '../src/domain/mechanics/tools/stock';
import { filledCells, setField, startMatch } from './helpers';

// показ на поле заканчивается сразу
const finishShows = () =>
  vi.mocked(stage.play).mockImplementation((_cue: Cue, next?: () => void) => next?.());

beforeEach(() => {
  Object.assign(climb, { step: 1, levels: {} });
  startMatch('rogue');
  finishShows();
});

describe('награда за комнату', () => {
  it('за первую комнату этажа причмочка на выбор', () => {
    startRoom('rows');
    finishRoom();
    expect(choice.open!.title).toBe('Выбери причмочку');
  });

  it('двери всегда предлагают разное: припасы и передышку', () => {
    for (let n = 0; n < 40; n++) {
      run.room = 0;
      openDoors();
      const notes = choice.open!.options.map(o => o.note).join(' ');
      const kinds = choice.open!.options.map(o => o.kind);
      if (!['торговля', 'редкость и проклятие'].includes(kinds[1]!))
        expect([...kinds].sort()).toEqual(['передышка', 'припасы']);
      expect(notes).not.toContain('ричмочк');
    }
  });

  it('за вторую комнату припасы целиком и сразу босс, без карточек', () => {
    run.room = 1;
    startRoom('rows', 'supplies');
    choice.open = null;
    const before = stockTotal();
    finishRoom();
    expect(stockTotal() - before).toBe(SUPPLIES);
    expect([choice.open, run.phase]).toEqual([null, 'boss']);
  });

  it('передышка сжигает нижние ряды, карточек тоже нет', () => {
    run.room = 1;
    startRoom('rows', 'heal');
    choice.open = null;
    setField(...Array<string>(HEAL_ROWS + 1).fill('#########.'));
    finishRoom();
    expect(filledCells()).toBe(9);
    expect(choice.open).toBeNull();
  });
});

describe('викторина без ошибок', () => {
  const answerAll = () => {
    openTrivia();
    for (let n = 0; n < TRIVIA.questions; n++) reply(quiz.solution!);
  };

  it('лишняя карточка ждёт следующий выбор', () => {
    answerAll();
    expect(cardsOnChoice()).toBe(REWARD_CHOICE.cards + REWARD_CHOICE.luckyExtra);
  });

  it('на последнем этаже её не обещают: выбирать уже не из чего', () => {
    run.floor = RUN_FLOORS;
    answerAll();
    expect(run.lucky).toBe(false);
    const banner = vi
      .mocked(stage.play)
      .mock.calls.map(([cue]) => cue)
      .filter(cue => cue.kind === 'banner')
      .at(-1);
    expect(JSON.stringify(banner)).not.toContain('карточек');
  });
});

describe('ослабленные редкие причмочки', () => {
  const made = (n: number, hit: () => boolean) => {
    const at: number[] = [];
    for (let i = 1; i <= n; i++) {
      spawnPiece();
      if (hit()) at.push(run.made);
    }
    return at;
  };
  it('легендарные выпадают примерно в 35% наборов, остальные редкие всегда', () => {
    const { done } = progress;
    progress.done = Object.fromEntries(keys(ACHIEVEMENTS).map(id => [id, true]));
    Object.assign(run, { relics: [], souvenirs: ['tnt', 'cat'] });
    const rolls = Array.from({ length: 400 }, freeRelics);
    progress.done = done;
    for (const id of ['friend', 'stick'] as const) {
      const share = rolls.filter(r => r.includes(id)).length / rolls.length;
      expect(share).toBeGreaterThan(0.25);
      expect(share).toBeLessThan(0.45);
    }
    expect(rolls.every(r => r.includes('forge') && r.includes('umbrella'))).toBe(true);
  });

  it('легендарная в лавке дороже редкой', () => {
    run.floor = 2;
    expect([shopPrice('relic'), shopPrice('legendary')]).toEqual([18, 28]);
  });

  it('желе каждая четырнадцатая фигура', () => {
    run.relics = ['friend'];
    const at = made(42, () => game.piece.prank === 'jelly');
    expect(at.length).toBeGreaterThan(1);
    expect(at.slice(1).map((v, i) => v - at[i])).toEqual(at.slice(1).map(() => 14));
  });
});
