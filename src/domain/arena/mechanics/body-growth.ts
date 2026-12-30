/** наросты: тело прибавляет по клетке на боку, число ограничено, при удаче игрока отваливаются */
import type { Point } from '../../types';
import { randomInt } from '../../common/random';
import { DIRECTIONS, type Direction } from '../direction';
import { type ArenaField, isFree } from '../field';
import { type FieldBody, sideCells, standBody } from './body-in-field';

export interface GrowthRules {
  max: number;
  topRows: number; // выше не растёт
  keepSide?: Direction; // этот бок не занимать
}

// где может вырасти клетка: у краёв боков. Середина бока всегда остаётся свободной, там метка ловушки
export function growthPlaces(field: ArenaField, body: FieldBody, { max, topRows, keepSide }: GrowthRules) {
  if (body.growths.length >= max) return [];
  return DIRECTIONS.filter(side => side !== keepSide)
    .flatMap(side => {
      const cells = sideCells(body, side);
      return cells.filter((_, i) => i !== cells.length >> 1);
    })
    .filter(([x, y]) => y >= topRows && isFree(field, x, y))
    .map(([x, y]): Point => [x - body.x, y - body.y]);
}

// почка: место будущего нароста, пока ещё не твёрдое. null: расти некуда
export function pickBud(field: ArenaField, body: FieldBody, rules: GrowthRules): Point | null {
  const places = growthPlaces(field, body, rules);
  return places.length ? places[randomInt(0, places.length - 1)] : null;
}

// почка твердеет, если её клетку не заняли; false: лопнула
export function hardenBud(field: ArenaField, body: FieldBody, bud: Point) {
  if (!isFree(field, body.x + bud[0], body.y + bud[1])) return false;
  body.growths.push(bud);
  standBody(field, body);
  return true;
}

// все наросты отвалились; возвращает клетки поля, где они были
export function shedGrowths(field: ArenaField, body: FieldBody): Point[] {
  const cells = body.growths.map(([dx, dy]): Point => [body.x + dx, body.y + dy]);
  body.growths = [];
  standBody(field, body);
  return cells;
}
