/** мышь: выбор области киркой */
import { clamp } from '../../domain/common/utils';
import { BOARD_COLUMNS, BOARD_ROWS, LAST_COLUMN, LAST_ROW } from '../../domain/config/shared/board-size';
import { game, tools } from '../../domain/state/state';
import { confirmAim } from '../../domain/mechanics/tools/tools';
import { $ } from '../common/dom';
import { boardRect } from '../canvas/field/canvas';

function aimAtPointer(e: PointerEvent) {
  const r = boardRect();
  tools.aim = {
    x: clamp(Math.floor(((e.clientX - r.left) / r.width) * BOARD_COLUMNS), 0, LAST_COLUMN),
    y: clamp(Math.floor(((e.clientY - r.top) / r.height) * BOARD_ROWS), 0, LAST_ROW),
  };
}

export function initPointer() {
  const board = $('board');
  board.addEventListener('pointermove', e => {
    if (game.state === 'aim') aimAtPointer(e);
  });
  board.addEventListener('pointerdown', e => {
    if (game.state !== 'aim') return;
    e.preventDefault();
    aimAtPointer(e);
    confirmAim();
  });
}
