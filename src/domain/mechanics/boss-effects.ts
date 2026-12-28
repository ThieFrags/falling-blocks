/** что делает каждый предмет */
import type { Point, ThrowKind } from '../types';
import { dice, randomInt, shuffle } from '../common/random';
import { keys } from '../common/utils';
import { COLORS, isColor } from '../config/rules';
import { THROWABLES } from '../content/bosses';
import { emit } from '../events/events';
import { boss, game } from '../state/state';
import { hasCurse } from '../rules/boss';
import { hasTrophy } from '../rules/perks';
import { cellsWhere, dropCell, junkRow, topOf } from '../engine/board';
import { unstick } from '../engine/movement';
import { resolve } from '../engine/resolve';
import { startPrank } from './pranks';

// Что делает предмет, если его не отбили. Ключи те же, что в THROWABLES.
// Пакости на время добавляет цикл под таблицей.
export const LANDINGS: Partial<Record<ThrowKind, (col: number) => void>> = {
  ball() {
    const columns = shuffle([...Array(10).keys()].filter(x => topOf(x) < 20)).slice(0, 4);
    for (const x of columns) {
      const to = x === 0 ? 1 : x === 9 ? 8 : x + (dice() < 0.5 ? 1 : -1),
        y = topOf(x);
      if (topOf(to) < 3) continue;
      const color = game.grid[y][x];
      game.grid[y][x] = null;
      dropCell(to, color);
    }
  },
  cake(col: number) {
    for (let i = 0; i < 3; i++) dropCell(col + i, 'cream');
  },
  gift(col: number) {
    if (dice() < 0.4) {
      startPrank();
      return;
    }
    const kinds = keys(LANDINGS).filter(k => k !== 'gift' && !hasCurse(k)),
      kind = kinds[randomInt(0, kinds.length - 1)];
    landItem(kind, Math.min(col, 10 - (THROWABLES[kind].wide ?? 1)));
    emit('bonus', 'В подарке: ' + THROWABLES[kind].name.toLowerCase());
  },
  coconut(col: number) {
    dropCell(col, 'junk');
    dropCell(col + 1, 'junk');
  },
  banana() {
    boss.slippery = 2;
  },
  slipper() {
    const side = dice() < 0.5 ? 1 : -1;
    game.grid = game.grid.map(r => r.map((_, x) => r[(x - side + 10) % 10]));
    emit('sound', 'thud');
  },
  pineapple() {
    shuffle([...Array(10).keys()])
      .slice(0, 3)
      .forEach(x => dropCell(x, 'junk'));
  },
  anchor(col: number) {
    const top = topOf(col),
      cells: Point[] = [];
    for (let y = top; y < Math.min(20, top + 5); y++) if (game.grid[y][col]) cells.push([col, y]);
    emit('sparks', cells);
    cells.forEach(([x, y]) => (game.grid[y][x] = null));
    emit('sound', 'thud');
  },
  puffer(col: number) {
    for (let i = 0; i < 4; i++) dropCell(col + (i % 2), 'junk');
  },
  rock() {
    game.grid.shift();
    game.grid.push(junkRow());
    emit('sound', 'thud');
  },
  crystal(col: number) {
    dropCell(col, 'hard');
  },
  disco() {
    game.grid = game.grid.map(r => r.map(c => (isColor(c) ? COLORS[randomInt(0, 6)] : c)));
  },
  bomb(col: number) {
    dropCell(col, 'bomb');
    boss.bombLeft = 6;
  },
  fire() {
    const covered = cellsWhere((c, x, y) => c && y > 0 && game.grid[y - 1][x]),
      cells = shuffle(covered).slice(0, 5);
    emit('sparks', cells);
    cells.forEach(([x, y]) => (game.grid[y][x] = null));
    emit('sound', 'thud');
  },
};

// пакости на время
for (const kind of ['hive', 'ink', 'lamp', 'vinyl', 'mic', 'lock', 'bongo'] as const)
  LANDINGS[kind] = () => {
    if (kind === 'ink') boss.inked = true;
    if (hasTrophy('octopus') && (kind === 'ink' || kind === 'lamp')) emit('bonus', 'Повязка Спрута защитила');
    else boss.curses[kind] = THROWABLES[kind].ms;
  };

export function landItem(kind: ThrowKind, col: number) {
  emit('bonus', THROWABLES[kind].name + '!');
  emit('itemLanded', kind);
  LANDINGS[kind]?.(col);
  resolve();
  unstick();
}
