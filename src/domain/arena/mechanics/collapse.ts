/** обрушение: куски фигур, под которыми пропала опора, падают целиком, по клетке за шаг */
import type { Point } from '../../types';
import { type AnyBattle, after, emit } from '../battle';
import {
  type ArenaField,
  NO_PIECE,
  type MovedBlock,
  type PlacedBlock,
  blockAt,
  cellIndex,
  isBody,
  isInside,
} from '../field';

// связанные сторонами блоки одной уложенной фигуры; мусор ни с чем не связан
export type Fragment = Point[];

export type CollapseEvent =
  | { kind: 'fell'; blocks: MovedBlock[]; ms: number } // спустились на клетку за ms
  | { kind: 'thudded'; blocks: PlacedBlock[]; rows: number }; // долетели; rows: сколько клеток падало

const isLedge = (field: ArenaField, x: number, y: number) => field.ledges.has(cellIndex(field, x, y));

// между двумя клетками одной фигуры нет опоры
const isLinked = (field: ArenaField, [x, y]: Point, [toX, toY]: Point) => {
  const from = blockAt(field, x, y)!,
    to = blockAt(field, toX, toY);
  if (!to || from.piece === NO_PIECE || from.piece !== to.piece) return false;
  return y === toY || !isLedge(field, x, Math.min(y, toY));
};

export function fragmentsOf(field: ArenaField): Fragment[] {
  const seen = new Set<number>(),
    fragments: Fragment[] = [];
  field.blocks.forEach((row, startY) =>
    row.forEach((block, startX) => {
      if (!block || seen.has(cellIndex(field, startX, startY))) return;
      const cells: Fragment = [[startX, startY]];
      seen.add(cellIndex(field, startX, startY));
      // список растёт, пока его обходим
      for (const [x, y] of cells)
        for (const next of [
          [x - 1, y],
          [x + 1, y],
          [x, y - 1],
          [x, y + 1],
        ] satisfies Point[]) {
          const index = cellIndex(field, ...next);
          if (!isInside(field, ...next) || seen.has(index) || !isLinked(field, [x, y], next)) continue;
          seen.add(index);
          cells.push(next);
        }
      fragments.push(cells);
    }),
  );
  return fragments;
}

// Держится тот, кто хоть одной клеткой стоит на полу, опоре, теле босса или на том, кто держится
export function looseFragments(field: ArenaField): Fragment[] {
  const fragments = fragmentsOf(field),
    owner = new Map<number, number>(),
    leaning = fragments.map(() => new Set<number>()), // кто стоит на этом куске
    held: number[] = [];
  fragments.forEach((cells, i) => cells.forEach(([x, y]) => owner.set(cellIndex(field, x, y), i)));
  fragments.forEach((cells, i) => {
    let isGrounded = false;
    for (const [x, y] of cells) {
      isGrounded ||= !isInside(field, x, y + 1) || isLedge(field, x, y) || isBody(field, x, y + 1);
      const below = isInside(field, x, y + 1) ? owner.get(cellIndex(field, x, y + 1)) : undefined;
      if (below !== undefined && below !== i) leaning[below].add(i);
    }
    if (isGrounded) held.push(i);
  });
  const standing = new Set(held);
  for (const i of held)
    for (const next of leaning[i])
      if (!standing.has(next)) {
        standing.add(next);
        held.push(next);
      }
  return fragments.filter((_, i) => !standing.has(i));
}

// опустить на клетку всё, что не держится; возвращает эти куски уже на новых местах
export function dropLoose(field: ArenaField): Fragment[] {
  const loose = looseFragments(field),
    cells = loose.flat(),
    blocks = cells.map(([x, y]) => blockAt(field, x, y));
  for (const [x, y] of cells) field.blocks[y][x] = null;
  cells.forEach(([x, y], i) => (field.blocks[y + 1][x] = blocks[i]));
  return loose.map(fragment => fragment.map(([x, y]): Point => [x, y + 1]));
}

const placed = (field: ArenaField, cells: Point[]): PlacedBlock[] =>
  cells.map(([x, y]) => ({ x, y, ...blockAt(field, x, y)! }));

interface CollapseOptions {
  fallMs: (step: number) => number; // сколько длится каждая следующая клетка падения, с нуля
  done: () => void; // всё остановилось
}

export function collapse(battle: AnyBattle, { fallMs, done }: CollapseOptions, step = 0) {
  const { field } = battle,
    falling = dropLoose(field);
  if (!falling.length) {
    done();
    return;
  }
  const ms = fallMs(step);
  const blocks = placed(field, falling.flat()).map(b => ({ ...b, fromX: b.x, fromY: b.y - 1 }));
  emit(battle, { kind: 'fell', blocks, ms });
  after(battle, ms, () => {
    const stillLoose = new Set(
      looseFragments(field).flatMap(cells => cells.map(c => cellIndex(field, ...c))),
    );
    const landed = falling.flat().filter(cell => !stillLoose.has(cellIndex(field, ...cell)));
    if (landed.length) emit(battle, { kind: 'thudded', blocks: placed(field, landed), rows: step + 1 });
    collapse(battle, { fallMs, done }, step + 1);
  });
}
