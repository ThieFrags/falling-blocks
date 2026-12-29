/** вагонетка, магнит, часы */
import { emit } from '../events/events';
import { stage } from '../ports/ports';
import { cat, game, run } from '../state/state';
import { updateLevel } from '../rules/difficulty';
import { cellsWhere, commonColor, dropCell, removeCells, topOf } from '../engine/board';
import { unstick } from '../engine/movement';
import { createPiece } from '../engine/pieces';
import { resolve } from '../engine/resolve';
import { damageBoss } from './boss';
import { gainFury } from './fury';
import { burnBottomRows } from './garbage';
import { noteSmash } from './rooms';
import { payFor } from './stock';

// Предметы по чертежам (только в забеге): вагонетка, магнит и часы.
export function applyCart() {
  const rows = [18, 19].filter(y => game.grid[y].some(Boolean));
  if (!rows.length) {
    emit('bonus', 'Сносить пока нечего');
    return;
  }
  payFor('cart');
  stage.play({ kind: 'cart', rows }, () => {
    noteSmash(cellsWhere((c, x, y) => c && rows.includes(y)).length);
    game.score += rows.length * 60 * game.level;
    burnBottomRows(rows.length);
    damageBoss(rows.length * 8);
    gainFury(12);
    resolve();
    unstick();
  });
}

// все клетки самого частого цвета складываются в кучу на четырёх самых низких столбцах
export function applyMagnet() {
  const color = commonColor([]),
    cells = cellsWhere(c => c === color);
  if (cells.length < 2) {
    emit('bonus', 'Стягивать нечего');
    return;
  }
  payFor('magnet');
  emit('sparks', cells);
  removeCells(cells);
  const wide = Math.min(4, Math.ceil(Math.sqrt(cells.length)) + 1);
  let at = 0,
    lowest = -1;
  for (let x = 0; x + wide <= 10; x++) {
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
  emit('bonus', 'Магнит стянул блоков: ' + cells.length);
  emit('sound', 'magnet');
  resolve();
  unstick();
}

// снимок перед каждой фиксацией фигуры
export function rememberMove() {
  if (!run.active || game.piece.tnt) return;
  const { t, mark, el: element } = game.piece;
  run.history.push({
    grid: game.grid.map(r => [...r]),
    t,
    mark,
    element,
    score: game.score,
    lines: game.lines,
    room: run.floor * 10 + run.room,
  });
  if (run.history.length > 3) run.history.shift();
}

export function applyRewind() {
  const last = run.history[run.history.length - 1];
  if (!last || last.room !== run.floor * 10 + run.room) {
    emit('bonus', 'Отматывать нечего');
    return;
  }
  payFor('rewind');
  run.history.pop();
  const { t, mark, el: element } = game.piece;
  game.queue.unshift(createPiece(t, mark, element));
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
