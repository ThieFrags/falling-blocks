/** что делает каждый предмет */
import { shuffle, randomInt } from '../core/utils';
import { topOf, hasCurse } from './boss';
import { game, boss } from '../core/state';
import { startPrank } from './pranks';
import { THROWABLES } from '../data/bosses';
import { showBonus } from '../ui/messages';
import { thud } from '../audio/effects';
import { cellsFx } from '../fx/particles';
import { junkRow, cellsWhere, resolve } from '../engine/board';
import { COLORS } from '../config/rules';
import { hasTrophy } from './perks';
import { itemSound } from '../audio/boss-tracks';
import { unstick } from '../engine/pieces';
import { drawGame } from '../render/board';

// Что делает предмет, если его не отбили. Ключи те же, что в THROWABLES.
export const LANDINGS = {
  ball() {
    const columns = shuffle([...Array(10).keys()].filter(x => topOf(x) < 20)).slice(0, 4);
    for (const x of columns) {
      const to = x === 0 ? 1 : x === 9 ? 8 : x + (Math.random() < 0.5 ? 1 : -1),
        y = topOf(x);
      if (topOf(to) < 3) continue;
      const color = game.grid[y][x];
      game.grid[y][x] = null;
      dropCell(to, color);
    }
  },
  cake(col) {
    for (let i = 0; i < 3; i++) dropCell(col + i, 'cream');
  },
  gift(col) {
    if (Math.random() < 0.4) {
      startPrank();
      return;
    }
    const kinds = Object.keys(LANDINGS).filter(k => k !== 'gift' && !hasCurse(k)),
      kind = kinds[randomInt(0, kinds.length - 1)];
    landItem(kind, Math.min(col, 10 - (THROWABLES[kind].wide ?? 1)));
    showBonus('В подарке: ' + THROWABLES[kind].name.toLowerCase());
  },
  coconut(col) {
    dropCell(col, 'junk');
    dropCell(col + 1, 'junk');
  },
  banana() {
    boss.slippery = 2;
  },
  slipper() {
    const side = Math.random() < 0.5 ? 1 : -1;
    game.grid = game.grid.map(r => r.map((_, x) => r[(x - side + 10) % 10]));
    thud();
  },
  pineapple() {
    shuffle([...Array(10).keys()])
      .slice(0, 3)
      .forEach(x => dropCell(x, 'junk'));
  },
  anchor(col) {
    const top = topOf(col),
      cells = [];
    for (let y = top; y < Math.min(20, top + 5); y++) if (game.grid[y][col]) cells.push([col, y]);
    cellsFx(cells);
    cells.forEach(([x, y]) => (game.grid[y][x] = null));
    thud();
  },
  puffer(col) {
    for (let i = 0; i < 4; i++) dropCell(col + (i % 2), 'junk');
  },
  rock() {
    game.grid.shift();
    game.grid.push(junkRow());
    thud();
  },
  crystal(col) {
    dropCell(col, 'hard');
  },
  disco() {
    game.grid = game.grid.map(r => r.map(c => (COLORS.includes(c) ? COLORS[randomInt(0, 6)] : c)));
  },
  bomb(col) {
    dropCell(col, 'bomb');
    boss.bombLeft = 6;
  },
  fire() {
    const covered = cellsWhere((c, x, y) => c && y > 0 && game.grid[y - 1][x]),
      cells = shuffle(covered).slice(0, 5);
    cellsFx(cells);
    cells.forEach(([x, y]) => (game.grid[y][x] = null));
    thud();
  },
};
// пакости на время
for (const kind of ['hive', 'ink', 'lamp', 'vinyl', 'mic', 'lock', 'bongo'])
  LANDINGS[kind] = () => {
    if (kind === 'ink') boss.inked = true;
    if (hasTrophy('octopus') && (kind === 'ink' || kind === 'lamp')) showBonus('Повязка Спрута защитила');
    else boss.curses[kind] = THROWABLES[kind].ms;
  };

export function landItem(kind, col) {
  showBonus(THROWABLES[kind].name + '!');
  itemSound(kind);
  LANDINGS[kind](col);
  resolve();
  unstick();
  drawGame();
}

// положить клетку сверху на столбец
export function dropCell(col, value) {
  const y = topOf(col) - 1;
  if (y >= 0) game.grid[y][col] = value;
}

// пластинка меняет стороны местами
export const steer = dx => (hasCurse('vinyl') ? -dx : dx);
