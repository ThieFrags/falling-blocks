import { beforeEach, describe, expect, it } from 'vitest';
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import { opposite, turnDirection } from '../src/domain/arena/direction';
import {
  aimQueue,
  countPiece,
  createSchedule,
  directionAfter,
  setPace,
  turnNow,
} from '../src/domain/arena/mechanics/turn-schedule';
import { createQueue, fillQueue } from '../src/domain/arena/piece-queue';

describe('расписание поворотов', () => {
  beforeEach(() => setRandomSource(seededRandom(1)));

  it('сторона каждой будущей фигуры известна заранее', () => {
    const schedule = createSchedule('down', 3, opposite);
    schedule.left = 2;
    expect([0, 1, 2, 3, 4, 5].map(n => directionAfter(schedule, n))).toEqual([
      'down',
      'down',
      'up',
      'up',
      'up',
      'down',
    ]);
  });

  it('обещанное сбывается: фигуры выходят туда, куда показывала очередь', () => {
    const schedule = createSchedule('left', 2, dir => turnDirection(dir, 1)),
      promised = [0, 1, 2, 3, 4, 5, 6].map(n => directionAfter(schedule, n));
    const real = promised.map(() => {
      const { dir } = schedule;
      if (countPiece(schedule)) turnNow(schedule);
      return dir;
    });
    expect(real).toEqual(promised);
  });

  it('«Дальше» считает фигуру в полёте, а Hold после обмена ждёт следующего хода', () => {
    const queue = createQueue(),
      schedule = createSchedule('down', 8, opposite);
    fillQueue(queue);
    queue.held = queue.next.shift()!;
    schedule.left = 1;
    aimQueue(queue, schedule, true);
    expect([queue.held.dir, queue.next[0].dir]).toEqual(['down', 'up']);
    queue.canHold = false;
    aimQueue(queue, schedule, true);
    expect(queue.held.dir).toBe('up');
    schedule.left = 2;
    aimQueue(queue, schedule, false);
    expect(queue.next.slice(0, 3).map(p => p.dir)).toEqual(['down', 'down', 'up']);
  });

  it('новый темп сокращает отсчёт, но не удлиняет', () => {
    const schedule = createSchedule('down', 8, opposite);
    setPace(schedule, 5);
    expect(schedule.left).toBe(5);
    schedule.left = 1;
    setPace(schedule, 4);
    expect(schedule).toMatchObject({ left: 1, every: 4 });
  });
});
