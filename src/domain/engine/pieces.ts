/** фигуры: создание и столкновения */
import type { ElementKind, Matrix, Piece } from '../types';
import { dice, randomInt, shuffle } from '../common/random';
import { SHAPES } from '../config/rules';
import { game, run } from '../state/state';
import { colorOf, hasRelic, perk } from '../rules/perks';
import { hooks } from './hooks';

export function makePiece() {
  if (!game.bag.length) game.bag = shuffle([0, 1, 2, 3, 4, 5, 6]);
  run.made++;
  const t = hasRelic('stick') && run.made % 5 === 0 ? 0 : game.bag.pop()!;
  let mark = -1; // радужная клетка: примерно одна фигура из десяти
  if (++game.rainbowDry * 0.015 * (1 + perk('star')) > dice()) {
    game.rainbowDry = 0;
    mark = randomInt(0, 3);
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
    x: (10 - m[0].length) >> 1,
    y: t === 0 ? -1 : 0,
  };
}

// фигура m в точке x, y задевает стену, дно или блок
export const collides = (m: Matrix, x: number, y: number) =>
  m.some((r, j) =>
    r.some((v, i) => v && (x + i < 0 || x + i > 9 || y + j > 19 || game.grid[y + j]?.[x + i])),
  );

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
