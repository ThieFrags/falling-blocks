/** вагонетка, магнит, часы */
import { BOARD_COLUMNS, BOARD_ROWS } from '../../config/shared/board-size';
import { SCORE_POINTS } from '../../config/shared/score-points';
import { MAGNET, REWIND_MOVES } from '../../config/shared/tool-effects';
import { BOSS_DAMAGE } from '../../config/modes/boss-fight';
import { FURY_GAIN } from '../../config/modes/rogue-fury';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { stage } from '../../ports/ports';
import { cat, game, run } from '../../state/state';
import { updateLevel } from '../../rules/difficulty';
import { isBossRush } from '../../rules/mode';
import { cartRows, magnetColors, perkPower } from '../../rules/perks';
import { cellsWhere, colorsByCount, dropCell, removeCells, topOf } from '../../engine/board';
import { unstick } from '../../engine/movement';
import { createPiece, remakePiece } from '../../engine/pieces';
import { resolve } from '../../engine/resolve';
import { damageBoss } from '../bosses/boss';
import { gainFury } from './fury';
import { burnBottomRows } from '../field/garbage';
import { noteSmash } from '../run/rooms';
import { payFor } from './stock';

// Предметы, которые бывают сувенирами в забеге и БОСС РАШ: вагонетка, магнит и часы.
export function applyCart() {
  const reach = cartRows(),
    bottom = Array.from({ length: reach }, (_, i) => BOARD_ROWS - reach + i);
  const rows = bottom.filter(y => game.grid[y].some(Boolean));
  if (!rows.length) {
    emit('bonus', 'Сносить пока нечего');
    return;
  }
  payFor('cart');
  stage.play({ kind: 'cart', rows }, () => {
    noteSmash(cellsWhere((c, x, y) => c && rows.includes(y)).length);
    game.score += rows.length * SCORE_POINTS.cartPerRow * game.level;
    burnBottomRows(rows.length);
    damageBoss(
      rows.length * BOSS_DAMAGE.cartPerRow * (1 + perkPower('cargo', UPGRADES_POWER.cargo.damageShare)),
    );
    gainFury(FURY_GAIN.cart);
    resolve();
    unstick();
  });
}

// все клетки самого частого цвета складываются в кучу на самых низких столбцах
export function applyMagnet() {
  const colors = colorsByCount()
    .slice(0, magnetColors())
    .filter(color => cellsWhere(c => c === color).length >= MAGNET.minBlocks);
  if (!colors.length) {
    emit('bonus', 'Стягивать нечего');
    return;
  }
  payFor('magnet');
  const pulled = colors.reduce((sum, color) => sum + pileUp(color), 0);
  emit('bonus', 'Магнит стянул блоков: ' + pulled);
  emit('sound', 'magnet');
  damageBoss(pulled * perkPower('spark', UPGRADES_POWER.spark.damagePerBlock));
  resolve();
  unstick();
}

// собрать один цвет в кучу; возвращает, сколько блоков в ней
function pileUp(color: string) {
  const cells = cellsWhere(c => c === color);
  emit('sparks', cells);
  removeCells(cells);
  const wide = Math.min(MAGNET.maxPileColumns, Math.ceil(Math.sqrt(cells.length)) + 1);
  let at = 0,
    lowest = -1;
  for (let x = 0; x + wide <= BOARD_COLUMNS; x++) {
    const depth = Math.min(...Array.from({ length: wide }, (_, i) => topOf(x + i)));
    if (depth > lowest) {
      lowest = depth;
      at = x;
    }
  }
  // кладём по одной на самый низкий столбец кучи, чтобы получилось ровно
  for (let i = 0; i < cells.length; i++) {
    const x = [...Array(wide).keys()].map(k => at + k).sort((a, b) => topOf(b) - topOf(a))[0];
    dropCell(x, color);
  }
  return cells.length;
}

// по этому номеру видно, что снимок из той же комнаты
const FLOOR_STEP = 10;
const roomId = () => run.floor * FLOOR_STEP + run.room;

// снимок перед каждой фиксацией фигуры
export function rememberMove() {
  if ((!run.active && !isBossRush()) || game.piece.tnt) return;
  const { t, mark, el: element } = game.piece;
  run.history.push({
    grid: game.grid.map(r => [...r]),
    t,
    mark,
    element,
    score: game.score,
    lines: game.lines,
    room: roomId(),
  });
  if (run.history.length > REWIND_MOVES) run.history.shift();
}

export function applyRewind() {
  const last = run.history[run.history.length - 1];
  if (!last || last.room !== roomId()) {
    emit('bonus', 'Отматывать нечего');
    return;
  }
  payFor('rewind');
  run.history.pop();
  run.isRewound = true;
  game.queue.unshift(remakePiece(game.piece));
  game.grid = last.grid;
  game.score = last.score;
  game.lines = last.lines;
  cat.linesAt = Math.min(cat.linesAt, game.lines);
  run.linesAt = Math.min(run.linesAt, game.lines);
  game.piece = createPiece(last.t, last.mark, last.element);
  updateLevel();
  emit('bonus', 'Ход отмотан');
  stage.play({ kind: 'rewind' });
}
