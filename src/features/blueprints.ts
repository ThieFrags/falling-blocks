/** вагонетка, магнит, часы */
import { game, audio, run, cat } from '../core/state';
import { showBonus } from '../ui/messages';
import { payFor } from './tools';
import { cartShow, rewindFx } from '../fx/show-run';
import { noteSmash, burnBottomRows } from './run';
import { cellsWhere, resolve, commonColor, removeCells } from '../engine/board';
import { damageBoss, topOf } from './boss';
import { gainFury } from './fury';
import { unstick, createPiece } from '../engine/pieces';
import { cellsFx } from '../fx/particles';
import { dropCell } from './boss-effects';
import { tone } from '../audio/synth';
import { updateLevel } from './difficulty';

// Предметы по чертежам (только в забеге): вагонетка, магнит и часы.
export function useCart() {
  const rows = [18, 19].filter(y => game.grid[y].some(Boolean));
  if (!rows.length) {
    showBonus('Сносить пока нечего');
    return;
  }
  payFor('cart');
  cartShow(rows, () => {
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
export function useMagnet() {
  const color = commonColor([]),
    cells = cellsWhere(c => c === color);
  if (cells.length < 2) {
    showBonus('Стягивать нечего');
    return;
  }
  payFor('magnet');
  cellsFx(cells);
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
  showBonus('Магнит стянул блоков: ' + cells.length);
  if (audio.ctx) tone(audio.ctx.currentTime, 90, 'sawtooth', 0.5, 0.6, 500, audio.sfxBus);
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

export function useRewind() {
  const last = run.history[run.history.length - 1];
  if (!last || last.room !== run.floor * 10 + run.room) {
    showBonus('Отматывать нечего');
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
  showBonus('Ход отмотан');
  rewindFx();
}
