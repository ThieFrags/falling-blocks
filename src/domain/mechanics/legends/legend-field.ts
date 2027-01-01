/** поле и здоровье легенды глазами сборки: чем бить и какие пустоты заливать */
import type { Point } from '../../types';
import { type AnyBattle, hit } from '../../arena/battle';
import { cellIndex, putBlock } from '../../arena/field';
import { flyerCells } from '../../arena/flight';
import { coveredHoles } from '../../arena/mechanics/plots';
import { legend } from '../../state/state';

export const middleOf = (cells: Point[]) => cells[cells.length >> 1];

// удар причмочкой или сувениром; здоровье у босса может быть не одно
export function strike(battle: AnyBattle, points: number, source: string, at?: Point) {
  const { takeHit = hit } = legend.logic!.souvenirs;
  takeHit(battle, points, source, at);
}

export const flyingPieces = (battle: AnyBattle) =>
  legend.logic!.souvenirs.flying?.(battle) ?? (battle.flyer ? [battle.flyer] : []);

// здесь сейчас летит фигура
export function isBusy(battle: AnyBattle) {
  const busy = new Set(
    flyingPieces(battle)
      .flatMap(flyerCells)
      .map(([x, y]) => cellIndex(battle.field, x, y)),
  );
  return ([x, y]: Point) => busy.has(cellIndex(battle.field, x, y));
}

// Залить пустоты под блоками, самые глубокие впереди. Летящим фигурам не мешаем
export function fillHoles(battle: AnyBattle, limit: number, look: string) {
  const { canFlood, plots } = legend.logic!.souvenirs,
    isTaken = isBusy(battle),
    filled: Point[] = [];
  for (const cell of coveredHoles(battle.field, plots(battle))) {
    if (filled.length === limit) break;
    if (isTaken(cell) || (canFlood && !canFlood(battle, cell))) continue;
    putBlock(battle.field, cell, look);
    filled.push(cell);
  }
  return filled;
}
