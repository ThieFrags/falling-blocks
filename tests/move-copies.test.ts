/** Запись ходов, эхо, круг призрака и прогноз: общие приёмы без босса. */
import { PLAIN_SOUVENIRS } from '../src/domain/arena/mechanics/plain-souvenirs';
import { describe, expect, it } from 'vitest';
import { COLORS, PIECE } from '../src/domain/config/shared/piece-shapes';
import { type AnyBattle, drainEvents } from '../src/domain/arena/battle';
import { type ArenaField, createField, fillField } from '../src/domain/arena/field';
import { flyerCells, landingOf, launch, rotate, shift } from '../src/domain/arena/flight';
import { type Legend } from '../src/domain/arena/legend';
import { clearRows } from '../src/domain/arena/mechanics/clear-rows';
import { aimCopy, dropCopy } from '../src/domain/arena/mechanics/copy-drop';
import { copyHeight, mostDangerous } from '../src/domain/arena/mechanics/echo-choice';
import { forecast } from '../src/domain/arena/mechanics/landing-forecast';
import {
  createCycle,
  finishRepeat,
  recordTurn,
  repeatedMove,
  startRepeat,
} from '../src/domain/arena/mechanics/ghost-cycle';
import {
  type MoveRecord,
  createTape,
  finishMove,
  moveMs,
  poseAt,
  startTrack,
  watchMove,
  writeMove,
} from '../src/domain/arena/mechanics/move-record';
import type { Direction } from '../src/domain/arena/direction';
import { drawnField, settle, startBattle } from './arena-helpers';

const LOOKS = { '#': 'junk' };
const PAUSES = { minMs: 100, maxMs: 400 };

// ход на пустом поле: повороты и сдвиг
function record(t: number, { turns = 0, side = 0, dir = 'down' as Direction } = {}): MoveRecord {
  const field = createField(10, 20),
    flyer = launch(field, t, COLORS[t], 0, dir),
    track = startTrack(flyer);
  for (let i = 0; i < turns; i++) rotate(field, flyer, 1);
  for (let i = 0; i < field.height; i++) if (side) shift(field, flyer, side);
  return finishMove(track, landingOf(field, flyer), PAUSES);
}
const picture = (rows: string[]): ArenaField => {
  const field = createField(10, 20);
  fillField(field, rows, LOOKS);
  return field;
};
const bottom = (field: ArenaField, rows: number) => drawnField(field).slice(-rows);

describe('запись хода', () => {
  it('помнит сдвиги и повороты по времени, а долгие паузы сжимает', () => {
    const field = createField(10, 20),
      flyer = launch(field, PIECE.T, 'red', 0, 'down'),
      track = startTrack(flyer);
    watchMove(track, flyer, 5000); // игрок задумался
    shift(field, flyer, 1);
    watchMove(track, flyer, 16);
    rotate(field, flyer, 1);
    watchMove(track, flyer, 16);
    const move = finishMove(track, landingOf(field, flyer), PAUSES);
    expect(move.path.map(step => step.ms)).toEqual([0, 400, 500, 600]);
    expect(move.path.map(step => step.x)).toEqual([3, 4, 4, 4]);
    expect(poseAt(move, 0)).toMatchObject({ x: 3, y: 0 });
    expect(poseAt(move, 450).m).not.toBe(move.m);
    expect(poseAt(move, moveMs(move) + 1000)).toMatchObject({ x: move.x, y: move.y, m: move.m });
  });

  it('лента хранит только последние ходы', () => {
    const tape = createTape(2),
      moves = [record(PIECE.I), record(PIECE.O), record(PIECE.T)];
    expect(moves.map(move => writeMove(tape, move))).toEqual([0, 1, 1]);
    expect(tape.records).toEqual(moves.slice(1));
  });
});

describe('копия хода', () => {
  it('ложится в свой столбец на нынешнюю поверхность, а не туда, где лежал образец', () => {
    const field = picture(['.........#', '.........#']);
    const { from, to, isCramped } = aimCopy(field, record(PIECE.I, { turns: 1, side: 1 }));
    expect(flyerCells(from).map(([, y]) => y)).toEqual([0, 1, 2, 3]);
    expect(flyerCells(to)).toEqual([14, 15, 16, 17].map(y => [9, y]));
    expect(isCramped).toBe(false);
  });

  it('под навес не заходит: падает сверху', () => {
    const field = picture(['###.......', '..........', '..........']);
    const { to } = aimCopy(field, record(PIECE.O, { side: -1 }));
    expect(Math.max(...flyerCells(to).map(([, y]) => y))).toBe(16);
  });

  it('возвращается с любой стороны, откуда входил образец', () => {
    for (const dir of ['left', 'up', 'right'] as const) {
      const move = record(PIECE.L, { side: 1, dir }),
        { to } = aimCopy(createField(10, 20), move);
      expect(flyerCells(to)).toEqual(flyerCells(move));
    }
  });

  const training: Legend = {
    key: 'training',
    name: '',
    line: '',
    hp: 100,
    size: { width: 10, height: 20 },
    phases: [{ name: '', from: 1, rule: '', help: '' }],
    extra: () => ({}),
    resolve: battle => clearRows(battle),
    souvenirs: PLAIN_SOUVENIRS,
    showcase: () => {},
    tricks: [],
    scenes: [],
  };
  const drop = (battle: AnyBattle, move: MoveRecord) => {
    const queue = structuredClone(battle.queue);
    battle.flyer = null;
    battle.stage = 'resolve';
    drainEvents(battle);
    dropCopy(battle, move, { look: 'stone', hardenMs: 100, fallMs: 100, breakMs: 100 });
    // пока копия летит, новая фигура не выходит
    const kinds: string[] = [];
    battle.steps.push({ ms: 0, run: () => kinds.push(...drainEvents(battle).map(e => e.kind)) });
    settle(training, battle);
    expect(battle.queue.held).toEqual(queue.held);
    expect(battle.queue.next[0].id).toBe(queue.next[1].id);
    return kinds;
  };

  it('сама собирает ряды и бьёт босса', () => {
    const battle = startBattle(training);
    fillField(battle.field, Array(4).fill('#########.'), LOOKS);
    drop(battle, record(PIECE.I, { turns: 1, side: 1 }));
    expect(battle.hp).toBe(30);
    expect(battle.field.blocks.flat().some(Boolean)).toBe(false);
  });

  it('если не помещается, рассыпается и поле не трогает', () => {
    const battle = startBattle(training);
    fillField(battle.field, Array(19).fill('##........'), LOOKS);
    const before = drawnField(battle.field);
    expect(drop(battle, record(PIECE.O, { side: -1 }))).toEqual(['copyFell', 'copyBroke']);
    expect(drawnField(battle.field)).toEqual(before);
    expect(battle.status).toBe('play');
  });
});

describe('выбор эха', () => {
  it('берёт копию, которая поднимет самый высокий столбец', () => {
    const moves = [record(PIECE.O), record(PIECE.I, { turns: 1, side: 1 }), record(PIECE.O, { side: -1 })];
    expect(mostDangerous(createField(10, 20), moves)).toBe(1);
    // слева выросла башня: теперь опаснее квадрат
    expect(mostDangerous(picture(Array(3).fill('#.........')), moves)).toBe(2);
  });

  it('при равенстве берёт более раннюю, а невлезающую не берёт', () => {
    const left = record(PIECE.O, { side: -1 }),
      middle = record(PIECE.O);
    expect(mostDangerous(createField(10, 20), [middle, left])).toBe(0);
    const field = picture(Array(19).fill('#.........'));
    expect(copyHeight(field, left)).toBe(-1);
    expect(mostDangerous(field, [left, middle])).toBe(1);
    expect(mostDangerous(field, [])).toBe(-1);
  });
});

describe('круг призрака', () => {
  it('пишет, потом повторяет по порядку, потом начинает заново', () => {
    const cycle = createCycle(2),
      [a, b, extra] = [record(PIECE.I), record(PIECE.O), record(PIECE.T)];
    expect(startRepeat(cycle)).toBe(false);
    expect([recordTurn(cycle, a), recordTurn(cycle, b), recordTurn(cycle, extra)]).toEqual([0, 1, null]);
    expect(repeatedMove(cycle)).toBe(null);
    expect([startRepeat(cycle), startRepeat(cycle)]).toEqual([true, false]);
    expect(repeatedMove(cycle)).toBe(a);
    expect(recordTurn(cycle, extra)).toBe(null); // ответы игрока не пишутся
    expect(finishRepeat(cycle)).toBe(false);
    expect(repeatedMove(cycle)).toBe(b);
    expect(finishRepeat(cycle)).toBe(true);
    expect([cycle.turn, cycle.tape.records]).toEqual([null, []]);
  });

  it('после круга даёт передышку: столько ходов не пишется', () => {
    const cycle = createCycle(1),
      move = record(PIECE.I);
    recordTurn(cycle, move);
    startRepeat(cycle);
    expect(finishRepeat(cycle, 2)).toBe(true);
    expect([1, 2, 3].map(() => recordTurn(cycle, move))).toEqual([null, null, 0]);
  });
});

describe('прогноз', () => {
  it('учитывает ряды, которые уберёт игрок, и не трогает поле', () => {
    const field = picture(['#.......##', '###....###']),
      before = drawnField(field),
      copy = record(PIECE.O, { side: -1 });
    const { turns, field: later } = forecast(field, [
      { land: now => landingOf(now, launch(now, PIECE.I, 'red', 0, 'down')) },
      { land: now => aimCopy(now, copy).to },
    ]);
    expect(turns.map(turn => turn.rows)).toEqual([[19], []]);
    expect(Math.max(...flyerCells(turns[1].flyer).map(([, y]) => y))).toBe(18);
    expect(bottom(later, 3)).toEqual(['##........', '##........', '#.......##']);
    expect(drawnField(field)).toEqual(before);
  });

  it('ряд уже собран, но ещё горит: копия ляжет так, будто его нет', () => {
    const copy = record(PIECE.O, { side: -1 }),
      aim = (rows: string[]) => forecast(picture(rows), [{ land: now => aimCopy(now, copy).to }]);
    expect(aim(['##########']).turns[0].flyer.y).toBe(18);
    expect(aim(['##########']).turns[0].rows).toEqual([]);
  });

  it('фигура, которой нет места, в прогнозе не ложится', () => {
    const field = picture(Array(19).fill('##........')),
      copy = record(PIECE.O, { side: -1 });
    const result = forecast(field, [{ land: now => aimCopy(now, copy).to, breaksOutside: true }]);
    expect(result.turns[0].isCramped).toBe(true);
    expect(drawnField(result.field)).toEqual(drawnField(field));
  });
});
