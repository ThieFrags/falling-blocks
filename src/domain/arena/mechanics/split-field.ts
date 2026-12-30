/** поле с двумя половинами: постройки растут от верхнего и нижнего края, ряды закрываются каждый к своему */
import type { Point } from '../../types';
import { type AnyBattle, after, emit } from '../battle';
import { type ArenaField, cellAt, cellIndex } from '../field';
import { clearLines, fullLines } from '../lines';

// край, к которому прижата постройка; он же направление полёта к ней
export type Side = 'up' | 'down';
export const SIDES: Side[] = ['up', 'down'];
export const otherSide = (side: Side): Side => (side === 'up' ? 'down' : 'up');

// первый ряд нижней половины
export const middleRow = (field: ArenaField) => field.height >> 1;
export const sideOfRow = (field: ArenaField, y: number): Side => (y < middleRow(field) ? 'up' : 'down');
// с какого ряда поля начинается половина
export const topOf = (field: ArenaField, side: Side) => (side === 'up' ? 0 : middleRow(field));

// Половина как отдельное поле. Клетки общие с целым: что изменится в половине, изменится и на поле
export function halfOf(field: ArenaField, side: Side): ArenaField {
  const top = topOf(field, side),
    height = side === 'up' ? middleRow(field) : field.height - top;
  const half = { ...field, height, blocks: field.blocks.slice(top, top + height) };
  const move = (cells: Set<number>) =>
    new Set(
      [...cells]
        .map(index => cellAt(field, index))
        .filter(([, y]) => y >= top && y < top + height)
        .map(([x, y]) => cellIndex(half, x, y - top)),
    );
  return { ...half, body: move(field.body), ledges: move(field.ledges) };
}

interface ClearHalvesOptions {
  ms: number; // сколько ряды горят, прежде чем исчезнуть
  cleared: (side: Side, lines: number, at: Point) => void; // at: середина убранного, в клетках поля
  done: () => void; // убирать больше нечего, бой продолжается
}

export function clearHalves(battle: AnyBattle, { ms, cleared, done }: ClearHalvesOptions) {
  const { field } = battle;
  if (!SIDES.some(side => fullLines(halfOf(field, side)).length)) {
    done();
    return;
  }
  after(battle, ms, () => {
    for (const side of SIDES) {
      const half = halfOf(field, side),
        lines = fullLines(half),
        top = topOf(field, side);
      if (!lines.length) continue;
      const blocks = clearLines(half, lines, side).map(block => ({ ...block, y: block.y + top }));
      emit(battle, { kind: 'cleared', blocks, lines: lines.length });
      cleared(side, lines.length, [field.width / 2, top + lines[lines.length >> 1]]);
    }
    if (battle.status === 'play') done();
  });
}
