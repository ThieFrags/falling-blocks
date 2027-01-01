/** зеркальная пара: две фигуры летят от середины в разные стороны, сдвиг общий, поворот отражённый */
import type { Matrix, Point } from '../../types';
import { COLORS, KICKS, KICKS_HALF_TURN, KICKS_I, PIECE } from '../../config/shared/piece-shapes';
import { LANDING_MOVES, LANDING_TIME_MS } from '../../config/shared/piece-speed';
import { type AnyBattle, emit } from '../battle';
import { turnMatrix, turnVector } from '../direction';
import type { ArenaField } from '../field';
import { type Flyer, advance, canAdvance, fits, flyerCells, launch, place } from '../flight';
import type { QueuedPiece } from '../piece-queue';
import { type Side, middleRow, sideOfRow } from './split-field';

const TURNS = 4;
const REFLECTED: Partial<Record<number, number>> = {
  [PIECE.S]: PIECE.Z,
  [PIECE.Z]: PIECE.S,
  [PIECE.J]: PIECE.L,
  [PIECE.L]: PIECE.J,
};
const reflected = (t: number) => REFLECTED[t] ?? t;
const turned = (m: Matrix, quarters: number): Matrix => (quarters ? turned(turnMatrix(m), quarters - 1) : m);

// часы падения: такие же поля есть у боя, поэтому обе фигуры живут по одним правилам
export interface FallClock {
  fallTime: number;
  landTime: number;
  landMoves: number;
}

// Нижнюю ведёт сам бой как battle.flyer, верхнюю двигаем здесь
export interface PairPartner extends FallClock {
  flyer: Flyer;
}

export interface Pair {
  up: Flyer;
  down: Flyer;
}

// нижняя такая, как в «Дальше», верхняя её отражение относительно середины
export function launchPair(field: ArenaField, { t, look, id }: QueuedPiece): Pair {
  const middle = middleRow(field),
    down = { ...launch(field, t, look, id, 'down'), y: middle },
    up = launch(field, reflected(t), COLORS[reflected(t)], id, 'up');
  return { down, up: { ...up, x: down.x, y: middle - up.m.length } };
}

// вместе они не выходят за середину: иначе повёрнутые фигуры наехали бы друг на друга
const isAllowed = (field: ArenaField, flyer: Flyer) =>
  fits(field, flyer) && flyerCells(flyer).every(([, y]) => sideOfRow(field, y) === flyer.dir);

const tryPair = (field: ArenaField, pair: Pair, up: Flyer, down: Flyer) => {
  if (!isAllowed(field, up) || !isAllowed(field, down)) return false;
  Object.assign(pair.up, up);
  Object.assign(pair.down, down);
  return true;
};

const movedBy = (flyer: Flyer, step: number): Flyer => ({ ...flyer, x: flyer.x + step });

// Сдвиг общий. Возвращает тех, кому помешали: пусто, значит обе сдвинулись, иначе обе остались на месте
export function shiftPair(field: ArenaField, pair: Pair, step: 1 | -1): Side[] {
  const [up, down] = [movedBy(pair.up, step), movedBy(pair.down, step)];
  if (tryPair(field, pair, up, down)) return [];
  return [up, down].filter(flyer => !isAllowed(field, flyer)).map(flyer => flyer.dir as Side);
}

// quarter: поворот верхней по часовой, 2 это пол-оборота; нижняя поворачивается навстречу.
// Отскок ищем один на двоих, поэтому после поворота пара остаётся отражением
export function turnPair(field: ArenaField, pair: Pair, quarter: 1 | -1 | 2) {
  const { up, down } = pair;
  if (up.t === PIECE.O) return false;
  const quarters = (quarter + TURNS) % TURNS,
    turns = (up.turns + quarters) % TURNS,
    table = up.t === PIECE.I ? KICKS_I : KICKS;
  const m = turned(up.m, quarters),
    downM = turned(down.m, TURNS - quarters);
  const kicks =
    quarter === 2
      ? KICKS_HALF_TURN
      : quarter > 0
        ? table[up.turns]
        : table[turns].map(([x, y]): Point => [-x, -y]);
  return kicks.some(kick => {
    const [dx, dy] = turnVector(kick, up.dir);
    return tryPair(
      field,
      pair,
      { ...up, m, turns, x: up.x + dx, y: up.y + dy },
      {
        ...down,
        m: downM,
        turns: (down.turns + TURNS - quarters) % TURNS,
        x: down.x + dx,
        y: down.y - dy,
      },
    );
  });
}

// движение на опоре даёт время заново, но не бесконечно
export function refreshClock(clock: FallClock) {
  if (!clock.landTime || clock.landMoves >= LANDING_MOVES) return;
  clock.landTime = 0;
  clock.landMoves++;
}

// обычное падение для верхней фигуры; true: она отстояла на опоре своё, пора укладывать
export function fallPartner(
  field: ArenaField,
  partner: PairPartner,
  dt: number,
  fallMs: number,
  landingMs = LANDING_TIME_MS,
) {
  if (!canAdvance(field, partner.flyer)) {
    partner.fallTime = 0;
    partner.landTime += dt;
    return partner.landTime >= landingMs;
  }
  partner.landTime = 0;
  partner.fallTime += dt;
  if (partner.fallTime < fallMs) return false;
  Object.assign(partner, { fallTime: 0, landMoves: 0 });
  advance(field, partner.flyer);
  return false;
}

// ход на этом не кончается: вторая ещё летит
export function lockPartner(battle: AnyBattle, { flyer }: PairPartner) {
  const { placed } = place(battle.field, flyer);
  emit(battle, { kind: 'locked', cells: placed, look: flyer.look });
}
