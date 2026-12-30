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

// Бок, до середины которого игрок дотянется кладкой: под ней не больше пустых клеток, чем тело в высоту.
// На одиноком столбике посреди пустого стакана тело было бы не поймать и сбоку не накормить
function isWithinReach(field: ArenaField, body: FieldBody, side: 'left' | 'right') {
  const [x, y] = sideMiddle(body, side);
  if (!isInside(field, x, y)) return true;
  let depth = 0;
  while (isFree(field, x, y + depth + 1)) depth++;
  return depth <= body.height;
}

// Удобство места: главное открытое небо, потом опора под ногами, потом доступные бока, низ стакана и свобода от стен
// пол или блок под серединой: метка снизу закрыта, и на весу он не висит
export function isSupported(field: ArenaField, body: FieldBody, [x, y]: Point) {
  const [underX, underY] = sideMiddle({ ...body, x, y }, 'down');
  return !isInside(field, underX, underY) || Boolean(blockAt(field, underX, underY));
}

const SKY = 8;
const SUPPORT = 4;
const SIDE = 2;
const LEVELS = 4; // четверть стакана ниже: на очко удобнее. На вершине кучи он загородил бы вход
function comfort(field: ArenaField, body: FieldBody, wallGap: number) {
  const isAwayFromWall = body.x >= wallGap && body.x + body.width + wallGap <= field.width;
  return (
    (isOpenAbove(field, body) ? SKY : 0) +
    (isSupported(field, body, [body.x, body.y]) ? SUPPORT : 0) +
    (isWithinReach(field, body, 'left') ? SIDE : 0) +
    (isWithinReach(field, body, 'right') ? SIDE : 0) +
    Math.floor((body.y / field.height) * LEVELS) +
    (isAwayFromWall ? 1 : 0)
  );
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
