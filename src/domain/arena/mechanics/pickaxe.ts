/** кирка: разбить ближайший блок на пути летящей фигуры */
import type { Point } from '../../types';
import { vectorOf } from '../direction';
import { type ArenaField, blockAt, isInside, takeBlocks } from '../field';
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

export function swingPickaxe(field: ArenaField, flyer: Flyer) {
  const target = pickaxeTarget(field, flyer);
  return target ? takeBlocks(field, [target])[0] : null;
}
