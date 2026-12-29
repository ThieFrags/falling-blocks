/** лёд, песок и лава */
import type { ElementKind } from '../../types';
import { dice, randomInt, shuffle } from '../../common/random';
import { BOARD_COLUMNS, LAST_ROW } from '../../config/shared/board-size';
import { ELEMENT_PIECES } from '../../config/modes/rogue-elements';
import { emit } from '../../events/events';
import { game, run } from '../../state/state';

// Живые блоки (только в забеге): фигура целиком изо льда, песка или лавы.
export const ELEMENTS: ElementKind[] = ['ice', 'sand', 'lava'];

export function rollElement() {
  if (!run.active || run.floor < ELEMENT_PIECES.fromFloor) return null;
  const isLivingRoom = run.phase === 'room' && run.type === 'living';
  const chance = isLivingRoom ? ELEMENT_PIECES.livingRoomChance : ELEMENT_PIECES.usualChance;
  return dice() < chance ? ELEMENTS[randomInt(0, ELEMENTS.length - 1)] : null;
}

// лава прожигает клетку под каждым своим столбцом и проваливается в неё
export function meltLava() {
  const p = game.piece;
  for (let i = 0; i < p.m[0].length; i++) {
    let low = -1;
    p.m.forEach((r, j) => {
      if (r[i]) low = j;
    });
    const x = p.x + i,
      y = p.y + low + 1;
    if (low < 0 || y < 1 || y > LAST_ROW || !game.grid[y][x]) continue;
    emit('sparks', [[x, y]]);
    game.grid[y][x] = 'lava';
    for (let j = 0; j < p.m.length; j++)
      if (p.m[j][i] && p.y + j >= 0) {
        game.grid[p.y + j][x] = null; // верхняя клетка столбца опускается вслед за остальными
        break;
      }
  }
}

const MAX_STEPS = 60; // защита от бесконечного осыпания

// песок осыпается вниз и вбок, пока есть куда
export function settleSand() {
  for (let moved = true, guard = 0; moved && guard < MAX_STEPS; guard++) {
    moved = false;
    for (let y = LAST_ROW - 1; y >= 0; y--)
      for (let x = 0; x < BOARD_COLUMNS; x++) {
        if (game.grid[y][x] !== 'sand') continue;
        const to = [0, ...shuffle([-1, 1])].find(
          d =>
            x + d >= 0 && x + d < BOARD_COLUMNS && !game.grid[y + 1][x + d] && (!d || !game.grid[y][x + d]),
        );
        if (to === undefined) continue;
        game.grid[y][x] = null;
        game.grid[y + 1][x + to] = 'sand';
        moved = true;
      }
  }
}
