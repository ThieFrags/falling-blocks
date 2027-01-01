/** летящая фигура: вход с любой стороны, сдвиг, поворот, место посадки */
import type { Matrix, Point } from '../types';
import { KICKS, KICKS_HALF_TURN, KICKS_I, PIECE, SHAPES, isColor } from '../config/shared/piece-shapes';
import { type Direction, isSideways, quarterOf, turnMatrix, turnVector, vectorOf } from './direction';
import { type ArenaField, blockAt, cellAt, cellIndex, isBody, isFree, isInside, putBlock } from './field';
import type { QueuedPiece } from './piece-queue';

export interface Flyer {
  id: number; // номер фигуры, останется на её блоках
  t: number; // номер в SHAPES
  m: Matrix; // как видно на экране
  turns: number; // поворот 0…3 относительно входа
  dir: Direction;
  look: string;
  x: number; // левый верхний угол матрицы
  y: number;
  mark?: number; // радужная клетка: в m на её месте двойка
  isJelly?: boolean;
  isTnt?: boolean; // динамит: одна клетка, на поле не остаётся
}

const TURNS = 4;
export const RAINBOW_CELL = 2;
export const RAINBOW_LOOK = 'rb'; // дальше цвет, который он унесёт

// Всё, что фигура принесла с собой из «Дальше»: арена выпускает её одинаково, а метки добавляет потом
export function carry(flyer: Flyer, { mark, isJelly }: Pick<QueuedPiece, 'mark' | 'isJelly'>): Flyer {
  if (mark === undefined && !isJelly) return flyer;
  let n = 0;
  const m = flyer.m.map(row => row.map(v => (v ? (n++ === mark ? RAINBOW_CELL : 1) : 0)));
  return { ...flyer, m, mark, isJelly };
}

// обратно в очередь или в Hold
export const queuedOf = ({ id, t, look, dir, mark, isJelly }: Flyer): QueuedPiece => ({
  id,
  t,
  look,
  dir,
  ...(mark !== undefined && { mark }),
  ...(isJelly && { isJelly }),
});

// динамит вместо этой фигуры, там же, где она летит
export function tntFrom(field: ArenaField, flyer: Flyer, look: string): Flyer {
  const middle = (flyer.m.length - 1) / 2,
    far = ([x, y]: Point) => Math.hypot(x - flyer.x - middle, y - flyer.y - middle),
    cells = flyerCells(flyer).sort((a, b) => far(a) - far(b)),
    [x, y] = cells.find(cell => isInside(field, ...cell)) ?? cells[0];
  return { id: flyer.id, t: -1, m: [[1]], turns: 0, dir: flyer.dir, look, x, y, isTnt: true };
}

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
  if (flyer.t === PIECE.O || flyer.isTnt) return false;
  let { m } = flyer;
  for (let i = 0; i < (quarter > 0 ? 1 : TURNS - 1); i++) m = turnMatrix(m);
  const table = flyer.t === PIECE.I ? KICKS_I : KICKS,
    turns = (flyer.turns + quarter + TURNS) % TURNS;
  const kicks = quarter > 0 ? table[flyer.turns] : table[turns].map(([x, y]): Point => [-x, -y]);
  return kicks.some(kick => apply(field, flyer, { ...moved(flyer, turnVector(kick, flyer.dir)), m, turns }));
}

export function rotateHalf(field: ArenaField, flyer: Flyer) {
  if (flyer.t === PIECE.O || flyer.isTnt) return false;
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

// радужная клетка запоминает цвет, на который упала
function lookOf(field: ArenaField, flyer: Flyer, [x, y]: Point) {
  if (flyer.m[y - flyer.y][x - flyer.x] !== RAINBOW_CELL) return flyer.look;
  const [dx, dy] = vectorOf(flyer.dir);
  let [i, j] = [x + dx, y + dy];
  while (isInside(field, i, j) && !blockAt(field, i, j)) [i, j] = [i + dx, j + dy];
  const look = blockAt(field, i, j)?.look ?? '';
  return RAINBOW_LOOK + (isColor(look) ? look : '');
}

const SPIN_CORNERS = 3;

// T-spin: последним был поворот, и заняты три угла из четырёх вокруг середины. Звать, когда фигура уже легла
export function isTwisted(field: ArenaField, { t, x, y }: Flyer) {
  if (t !== PIECE.T) return false;
  const corners: Point[] = [
    [x, y],
    [x + 2, y],
    [x, y + 2],
    [x + 2, y + 2],
  ];
  return corners.filter(([i, j]) => !isFree(field, i, j)).length >= SPIN_CORNERS;
}

// Поле изменилось под летящей фигурой: отодвинуть её назад, пока не поместится
export function makeRoom(field: ArenaField, flyer: Flyer) {
  const [dx, dy] = vectorOf(flyer.dir),
    pushed = { ...flyer };
  for (let i = 0; i <= field.width + field.height; i++) {
    if (fits(field, pushed)) {
      Object.assign(flyer, pushed);
      return;
    }
    pushed.x -= dx;
    pushed.y -= dy;
  }
}

// Уложить на поле. outside: сколько клеток осталось за краем входа, их на поле нет
export function place(field: ArenaField, flyer: Flyer) {
  const cells = flyerCells(flyer),
    placed = cells.filter(([x, y]) => isInside(field, x, y));
  const looks = new Map(placed.map(cell => [cell, lookOf(field, flyer, cell)]));
  for (const cell of placed) putBlock(field, cell, looks.get(cell)!, flyer.id);
  return { placed, outside: cells.length - placed.length };
}
