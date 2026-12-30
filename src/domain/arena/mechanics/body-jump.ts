/** безопасный прыжок тела: только в свободную область, вход фигур остаётся открытым */
import type { Point } from '../../types';
import { randomInt } from '../../common/random';
import { type ArenaField, blockAt, isFree, isInside } from '../field';
import { type FieldBody, bodyCells, bodyCenter, sideMiddle, standBody } from './body-in-field';
import { isCaught } from './side-trap';

export interface JumpRules {
  topRows: number; // столько верхних рядов не занимать
  minDistance: number; // на сколько клеток от прошлого места, не меньше
  wallGap: number; // сколько клеток до стены хорошо бы оставить
}

// тело ставят на место, где сейчас стоит оно само, поэтому свои клетки не мешают
const isOwn = (body: FieldBody, x: number, y: number) =>
  bodyCells(body).some(([ownX, ownY]) => ownX === x && ownY === y);

export const canStand = (field: ArenaField, body: FieldBody, [x, y]: Point, topRows: number) =>
  bodyCells({ ...body, x, y }).every(
    ([cx, cy]) => cy >= topRows && (isFree(field, cx, cy) || isOwn(body, cx, cy)),
  );

export const freeSpots = (field: ArenaField, body: FieldBody, topRows: number): Point[] =>
  Array.from({ length: field.width * field.height }, (_, i): Point => [
    i % field.width,
    Math.floor(i / field.width),
  ]).filter(spot => canStand(field, body, spot, topRows));

// над серединой места нет ни блока: туда можно и попасть, и дотянуться
function isOpenAbove(field: ArenaField, body: FieldBody) {
  const [x, y] = sideMiddle(body, 'up');
  return Array.from({ length: y + 1 }, (_, row) => row).every(row => !blockAt(field, x, row));
}

// Удобство места: главное открытое небо, потом опора под ногами, потом свобода по бокам
const SKY = 4;
const SUPPORT = 2;
function comfort(field: ArenaField, body: FieldBody, wallGap: number) {
  const [x, y] = sideMiddle(body, 'down'),
    isSupported = !isInside(field, x, y) || Boolean(blockAt(field, x, y)),
    isAwayFromWall = body.x >= wallGap && body.x + body.width + wallGap <= field.width;
  return (isOpenAbove(field, body) ? SKY : 0) + (isSupported ? SUPPORT : 0) + (isAwayFromWall ? 1 : 0);
}

// Случайное из самых удобных мест; туда, где тело сразу окажется в ловушке, не прыгает.
// null: подходящей площадки нет
export function pickSpot(field: ArenaField, body: FieldBody, rules: JumpRules): Point | null {
  const [fromX, fromY] = bodyCenter(body);
  let best = -1,
    spots: Point[] = [];
  for (const [x, y] of freeSpots(field, body, rules.topRows)) {
    const there = { ...body, x, y },
      [toX, toY] = bodyCenter(there);
    if (Math.hypot(toX - fromX, toY - fromY) < rules.minDistance || isCaught(field, there)) continue;
    const score = comfort(field, there, rules.wallGap);
    if (score > best) [best, spots] = [score, []];
    if (score === best) spots.push([x, y]);
  }
  return spots.length ? spots[randomInt(0, spots.length - 1)] : null;
}

export function moveBody(field: ArenaField, body: FieldBody, [x, y]: Point) {
  Object.assign(body, { x, y });
  standBody(field, body);
}
