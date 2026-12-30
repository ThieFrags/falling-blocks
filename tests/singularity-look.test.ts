// Облик Сингулярности: поля вкладки «Облик» и общие эффекты притяжения
import { describe, expect, it } from 'vitest';
import { blocksWhere, isBody, isFree } from '../src/domain/arena/field';
import { fits } from '../src/domain/arena/flight';
import { createBattle, jumpToPhase } from '../src/domain/arena/legend';
import { singularity } from '../src/domain/mechanics/legends/singularity/singularity';
import { bendPoint } from '../src/app/canvas/legends/effects/lens';
import { slidePose, spiralPose, stretchPose } from '../src/app/canvas/legends/effects/suction';

describe('поле вкладки «Облик»', () => {
  it.each(singularity.phases.map((phase, i) => [phase.name, i] as const))(
    '%s: всё стоит по правилам',
    (_, i) => {
      const battle = createBattle(singularity);
      jumpToPhase(singularity, battle, i);
      singularity.showcase(battle);
      const { field, flyer, eye } = battle;
      expect(field.blocks.every(row => row.length === field.width)).toBe(true);
      expect(blocksWhere(field, (_block, x, y) => isBody(field, x, y))).toEqual([]);
      expect(fits(field, flyer!)).toBe(true);
      if (eye) expect(isFree(field, ...eye.cell)).toBe(true);
    },
  );
});

describe('всасывание', () => {
  it('блок по спирали начинает со своего места и приходит точно в цель', () => {
    const start = spiralPose([2, 3], [9, 9], 0),
      end = spiralPose([2, 3], [9, 9], 1);
    expect([start.dx, start.dy]).toEqual([expect.closeTo(0), expect.closeTo(0)]);
    expect([end.dx, end.dy]).toEqual([expect.closeTo(7), expect.closeTo(6)]);
    expect(end.scaleX).toBeCloseTo(0);
  });

  it('у вытянутой фигуры нет щелей, а клетка pivot остаётся на месте', () => {
    const [front, back] = [
      stretchPose([5, 5], [5, 5], [0, 1], 0.3),
      stretchPose([5, 4], [5, 5], [0, 1], 0.3),
    ];
    expect([Math.abs(front.dx), Math.abs(front.dy)]).toEqual([0, 0]);
    // середины соседних клеток разошлись ровно на новую высоту клетки
    expect(front.dy - back.dy + 1).toBeCloseTo(back.scaleY);
  });

  it('съехавший блок заканчивает ровно в своей клетке', () => {
    const pose = slidePose({ x: 4, y: 6, fromX: 2, fromY: 6, look: '#fff', piece: 0 }, 1);
    expect([pose.dx, pose.dy, pose.scaleX, pose.scaleY].map(v => Math.abs(v!))).toEqual([
      0,
      0,
      expect.closeTo(1),
      expect.closeTo(1),
    ]);
  });
});

it('сетка проседает к тяжёлой точке, а дальше её досягаемости ровная', () => {
  const mass = { x: 10, y: 10, reach: 8, pull: 1 };
  expect(bendPoint([1, 10], [mass])).toEqual([1, 10]);
  const [x, y] = bendPoint([6, 10], [mass]);
  expect(x).toBeGreaterThan(6);
  expect(y).toBeCloseTo(10);
});
