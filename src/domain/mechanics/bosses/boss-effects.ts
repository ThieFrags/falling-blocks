/** что делает каждый предмет */
import type { Point, ThrowKind } from '../../types';
import { coin, dice, randomInt, shuffle } from '../../common/random';
import { keys } from '../../common/utils';
import { BOARD_COLUMNS, BOARD_ROWS, LAST_COLUMN } from '../../config/shared/board-size';
import { COLORS, isColor } from '../../config/shared/piece-shapes';
import { BOSS_ITEMS } from '../../config/modes/boss-items';
import { THROWABLES } from '../../content/bosses';
import { emit } from '../../events/events';
import { boss, game } from '../../state/state';
import { hasCurse } from '../../rules/boss';
import { hasTrophy } from '../../rules/perks';
import { cellsWhere, dropCell, junkRow, topOf } from '../../engine/board';
import { unstick } from '../../engine/movement';
import { resolve } from '../../engine/resolve';
import { startPrank } from '../field/pranks';

// Что делает предмет, если его не отбили. Ключи те же, что в THROWABLES.
// Пакости на время добавляет цикл под таблицей.
export const LANDINGS: Partial<Record<ThrowKind, (col: number) => void>> = {
  ball() {
    const columns = shuffle([...Array(BOARD_COLUMNS).keys()].filter(x => topOf(x) < BOARD_ROWS)).slice(
      0,
      BOSS_ITEMS.ball.columns,
    );
    for (const x of columns) {
      const to = x === 0 ? 1 : x === LAST_COLUMN ? LAST_COLUMN - 1 : x + (coin() ? 1 : -1),
        y = topOf(x);
      if (topOf(to) < BOSS_ITEMS.ball.minFreeRows) continue;
      const color = game.grid[y][x];
      game.grid[y][x] = null;
      dropCell(to, color);
    }
  },
  cake(col: number) {
    for (let i = 0; i < BOSS_ITEMS.cake.columns; i++) dropCell(col + i, 'cream');
  },
  gift(col: number) {
    if (dice() < BOSS_ITEMS.gift.prankChance) {
      startPrank();
      return;
    }
    const kinds = keys(LANDINGS).filter(k => k !== 'gift' && !hasCurse(k)),
      kind = kinds[randomInt(0, kinds.length - 1)];
    landItem(kind, Math.min(col, BOARD_COLUMNS - (THROWABLES[kind].wide ?? 1)));
    emit('bonus', 'В подарке: ' + THROWABLES[kind].name.toLowerCase());
  },
  coconut(col: number) {
    for (let i = 0; i < BOSS_ITEMS.coconut.blocks; i++) dropCell(col + i, 'junk');
  },
  banana() {
    boss.slippery = BOSS_ITEMS.banana.pieces;
  },
  slipper() {
    const side = coin() ? 1 : -1;
    game.grid = game.grid.map(r => r.map((_, x) => r[(x - side + BOARD_COLUMNS) % BOARD_COLUMNS]));
    emit('sound', 'thud');
  },
  pineapple() {
    shuffle([...Array(BOARD_COLUMNS).keys()])
      .slice(0, BOSS_ITEMS.pineapple.blocks)
      .forEach(x => dropCell(x, 'junk'));
  },
  anchor(col: number) {
    const top = topOf(col),
      cells: Point[] = [];
    for (let y = top; y < Math.min(BOARD_ROWS, top + BOSS_ITEMS.anchor.blocks); y++)
      if (game.grid[y][col]) cells.push([col, y]);
    emit('sparks', cells);
    cells.forEach(([x, y]) => (game.grid[y][x] = null));
    emit('sound', 'thud');
  },
  puffer(col: number) {
    const { side } = BOSS_ITEMS.puffer;
    for (let i = 0; i < side * side; i++) dropCell(col + (i % side), 'junk');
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
    game.grid = game.grid.map(r => r.map(c => (isColor(c) ? COLORS[randomInt(0, COLORS.length - 1)] : c)));
  },
  bomb(col: number) {
    dropCell(col, 'bomb');
    boss.bombLeft = BOSS_ITEMS.bomb.pieces;
  },
  fire() {
    const covered = cellsWhere((c, x, y) => c && y > 0 && game.grid[y - 1][x]),
      cells = shuffle(covered).slice(0, BOSS_ITEMS.fire.holes);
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
