/** кирка: разбить ближайший блок на пути летящей фигуры */
import type { Point } from '../../types';
import { isSideways, vectorOf } from '../direction';
import { type ArenaField, blockAt, isInside, rectCells, takeBlocks } from '../field';
import { type Flyer, flyerCells } from '../flight';

// Ближайший по ходу полёта; из одинаково близких тот, что ближе к середине фигуры
export function pickaxeTarget(field: ArenaField, flyer: Flyer): Point | null {
  const [dx, dy] = vectorOf(flyer.dir),
    middle = (flyer.m.length - 1) / 2;
  const targets = flyerCells(flyer).flatMap(([x, y]) => {
    const aside = Math.abs(dx ? y - flyer.y - middle : x - flyer.x - middle);
    for (let far = 1; ; far++) {
      const cell: Point = [x + dx * far, y + dy * far];
      if (blockAt(field, ...cell)) return [{ cell, far, aside }];
      if (!isInside(field, ...cell) && isInside(field, x, y)) return [];
      if (far > field.width + field.height) return [];
    }
  });
  targets.sort((a, b) => a.far - b.far || a.aside - b.aside);
  return targets[0]?.cell ?? null;
}

// Сколько клеток захватывает в каждую сторону от цели: y вдоль полёта, x поперёк
export interface PickaxeReach {
  x: number;
  y: number;
}

// цель в списке первая
export function swingPickaxe(field: ArenaField, flyer: Flyer, reach: PickaxeReach = { x: 0, y: 0 }) {
  const target = pickaxeTarget(field, flyer);
  if (!target) return [];
  const { x, y } = isSideways(flyer.dir) ? { x: reach.y, y: reach.x } : reach,
    around = rectCells(target[0] - x, target[1] - y, 2 * x + 1, 2 * y + 1);
  return takeBlocks(field, [target, ...around]);
}
