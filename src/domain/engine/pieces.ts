/** фигуры: создание и столкновения */
import type { ElementKind, Matrix, Piece } from '../types';
import { dice, randomInt, shuffle } from '../common/random';
import { BOARD_COLUMNS, LAST_COLUMN, LAST_ROW } from '../config/shared/board-size';
import { RAINBOW_CHANCE_STEP } from '../config/shared/color-blasts';
import { PIECE, SHAPES } from '../config/shared/piece-shapes';
import { RELICS_POWER, UPGRADES_POWER } from '../config/modes/rogue-upgrades';
import { game, run } from '../state/state';
import { isGrabbed } from '../rules/boss';
import { isPure } from '../rules/mode';
import { colorOf, hasRelic, perkPower } from '../rules/perks';
import { hooks } from './hooks';

const CELLS_IN_PIECE = 4;

export function makePiece() {
  if (!game.bag.length) game.bag = shuffle([...SHAPES.keys()]);
  run.made++;
  const t = hasRelic('stick') && run.made % RELICS_POWER.stick.every === 0 ? PIECE.I : game.bag.pop()!;
  let mark = -1; // какая клетка радужная
  if (
    !isPure() &&
    ++game.rainbowDry * RAINBOW_CHANCE_STEP * (1 + perkPower('star', UPGRADES_POWER.star.chanceShare)) >
      dice()
  ) {
    game.rainbowDry = 0;
    mark = randomInt(0, CELLS_IN_PIECE - 1);
  }
  return createPiece(t, mark, hooks.rollElement());
}

// element: null или 'ice', 'sand', 'lava', см. mechanics/elements
export function createPiece(t: number, mark = -1, element: ElementKind | null = null): Piece {
  let n = 0;
  const m = SHAPES[t].map(r => r.map(v => (v ? (n++ === mark ? 2 : 1) : 0)));
  return {
    m,
    t,
    mark,
    el: element,
    s: 0,
    c: element ?? colorOf(t),
    x: (BOARD_COLUMNS - m[0].length) >> 1,
    y: t === PIECE.I ? -1 : 0,
  };
}

// фигура m в точке x, y задевает стену, дно, блок или столбец под щупальцем
export const collides = (m: Matrix, x: number, y: number) =>
  m.some((r, j) =>
    r.some(
      (v, i) =>
        v &&
        (x + i < 0 ||
          x + i > LAST_COLUMN ||
          y + j > LAST_ROW ||
          game.grid[y + j]?.[x + i] ||
          isGrabbed(x + i)),
    ),
  );

// та же фигура с начала: наверху и не повёрнута, но с метками босса
export const remakePiece = (p: Pick<Piece, 't' | 'mark' | 'el' | 'isStone' | 'isBoxed'>): Piece => ({
  ...createPiece(p.t, p.mark, p.el),
  isStone: p.isStone,
  isBoxed: p.isBoxed,
});

export const tntPiece = (x: number, y: number): Piece => ({
  m: [[1]],
  t: -1,
  s: 0,
  c: '#ff4d4d',
  mark: -1,
  el: null,
  tnt: true,
  x,
  y,
});
