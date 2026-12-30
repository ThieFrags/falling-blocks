/** летящая фигура: вход с любой стороны, сдвиг, поворот, место посадки */
import type { Matrix, Point } from '../types';
import { KICKS, KICKS_HALF_TURN, KICKS_I, PIECE, SHAPES } from '../config/shared/piece-shapes';
import { type Direction, isSideways, quarterOf, turnMatrix, turnVector, vectorOf } from './direction';
import { type ArenaField, blockAt, cellAt, cellIndex, isBody, isInside, putBlock } from './field';

export interface Flyer {
  id: number; // номер фигуры, останется на её блоках
  t: number; // номер в SHAPES
  m: Matrix; // как видно на экране
  turns: number; // поворот 0…3 относительно входа
  dir: Direction;
  look: string;
  x: number; // левый верхний угол матрицы
  y: number;
}

const TURNS = 4;

// Фигура у середины своего края. С любой стороны входит одинаково: той же гранью вперёд
export function launch(field: ArenaField, t: number, look: string, id: number, dir: Direction): Flyer {
  let m = SHAPES[t];
  const size = m.length,
    [width, height] = isSideways(dir) ? [field.height, field.width] : [field.width, field.height];
  let [x, y] = [(width - size) >> 1, t === PIECE.I ? -1 : 0],
    depth = height,
    across = width;
  for (let i = 0; i < quarterOf(dir); i++) {
    m = turnMatrix(m);
    [x, y] = [depth - y - size, x];
    [depth, across] = [across, depth];
  }
  return { id, t, m, turns: 0, dir, look, x, y };
}

export const flyerCells = (flyer: Pick<Flyer, 'm' | 'x' | 'y'>): Point[] =>
  flyer.m.flatMap((row, j) => row.flatMap((v, i): Point[] => (v ? [[flyer.x + i, flyer.y + j]] : [])));

// за краем, с которого фигура вошла: там она ещё не на поле, но столкнуться не с чем
export function isBehindEntry(field: ArenaField, dir: Direction, x: number, y: number) {
  if (dir === 'down') return y < 0 && x >= 0 && x < field.width;
  if (dir === 'up') return y >= field.height && x >= 0 && x < field.width;
  if (dir === 'right') return x < 0 && y >= 0 && y < field.height;
  return x >= field.width && y >= 0 && y < field.height;
}

// Опора прошла бы сквозь фигуру: в такое место не сдвинуть и не повернуть, пробуем следующий отскок
export const isPierced = (field: ArenaField, flyer: Flyer) =>
  field.ledges.size > 0 &&
  flyerCells(flyer).some(
    ([x, y]) =>
      isInside(field, x, y) &&
      field.ledges.has(cellIndex(field, x, y)) &&
      flyer.m[y - flyer.y + 1]?.[x - flyer.x],
  );

export const fits = (field: ArenaField, flyer: Flyer) =>
  !isPierced(field, flyer) &&
  flyerCells(flyer).every(([x, y]) =>
    isInside(field, x, y)
      ? !blockAt(field, x, y) && !isBody(field, x, y)
      : isBehindEntry(field, flyer.dir, x, y),
  );

// опора под клеткой держит только падение вниз
const isHeldByLedge = (field: ArenaField, flyer: Flyer) =>
  flyer.dir === 'down' &&
  flyerCells(flyer).some(([x, y]) => isInside(field, x, y) && field.ledges.has(cellIndex(field, x, y)));

const moved = (flyer: Flyer, [dx, dy]: Point): Flyer => ({ ...flyer, x: flyer.x + dx, y: flyer.y + dy });

export const canAdvance = (field: ArenaField, flyer: Flyer) =>
  !isHeldByLedge(field, flyer) && fits(field, moved(flyer, vectorOf(flyer.dir)));

// Поворот перенёс бы фигуру через опору целиком: само место свободно, поэтому fits этого не видит
function hopsLedge(field: ArenaField, before: Flyer, next: Flyer) {
  const from = flyerCells(before),
    to = flyerCells(next);
  return [...field.ledges].some(index => {
    const [x, y] = cellAt(field, index),
      isAbove = (cells: Point[]) => cells.filter(cell => cell[0] === x).map(cell => cell[1] <= y);
    const [was, now] = [isAbove(from), isAbove(to)];
    return was.length > 0 && now.length > 0 && was[0] !== now[0];
  });
}

function apply(field: ArenaField, flyer: Flyer, next: Flyer) {
  if (!fits(field, next) || hopsLedge(field, flyer, next)) return false;
  Object.assign(flyer, next);
  return true;
}

// шаг вперёд; false: фигура стоит на опоре
export function advance(field: ArenaField, flyer: Flyer) {
  if (!canAdvance(field, flyer)) return false;
  Object.assign(flyer, moved(flyer, vectorOf(flyer.dir)));
  return true;
}

// поперёк полёта: side −1 влево или вверх, 1 вправо или вниз
export const shift = (field: ArenaField, flyer: Flyer, side: number) =>
  apply(field, flyer, moved(flyer, isSideways(flyer.dir) ? [0, side] : [side, 0]));

// Поворот по экрану: quarter 1 по часовой, −1 против. Отскоки от стен те же, что в игре, только повёрнуты
// вместе с направлением полёта
export function rotate(field: ArenaField, flyer: Flyer, quarter: 1 | -1) {
  if (flyer.t === PIECE.O) return false;
  let { m } = flyer;
  for (let i = 0; i < (quarter > 0 ? 1 : TURNS - 1); i++) m = turnMatrix(m);
  const table = flyer.t === PIECE.I ? KICKS_I : KICKS,
    turns = (flyer.turns + quarter + TURNS) % TURNS;
  const kicks = quarter > 0 ? table[flyer.turns] : table[turns].map(([x, y]): Point => [-x, -y]);
  return kicks.some(kick => apply(field, flyer, { ...moved(flyer, turnVector(kick, flyer.dir)), m, turns }));
}

export function rotateHalf(field: ArenaField, flyer: Flyer) {
  if (flyer.t === PIECE.O) return false;
  const m = turnMatrix(turnMatrix(flyer.m)),
    turns = (flyer.turns + 2) % TURNS;
  return KICKS_HALF_TURN.some(kick =>
    apply(field, flyer, { ...moved(flyer, turnVector(kick, flyer.dir)), m, turns }),
  );
}

// где фигура остановится, если её сбросить сейчас
export function landingOf(field: ArenaField, flyer: Flyer): Flyer {
  const ghost = { ...flyer };
  while (advance(field, ghost));
  return ghost;
}

// Уложить на поле. outside: сколько клеток осталось за краем входа, их на поле нет
export function place(field: ArenaField, flyer: Flyer) {
  const cells = flyerCells(flyer),
    placed = cells.filter(([x, y]) => isInside(field, x, y));
  for (const cell of placed) putBlock(field, cell, flyer.look, flyer.id);
  return { placed, outside: cells.length - placed.length };
}
