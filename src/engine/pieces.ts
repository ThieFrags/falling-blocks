/** фигуры: создание, движение, повороты, hold */
import type { ElementKind, Matrix, Piece } from '../types';
import { game, run, boss } from '../core/state';
import { dice, randomInt, shuffle } from '../core/random';
import { hasRelic, perk, colorOf, floorCurse } from '../features/perks';
import { rollElement } from '../features/elements';
import { SHAPES, KICKS_I, KICKS } from '../config/rules';
import { hasCurse } from '../features/boss';
import { spawnPiece } from './board';
import { cutDas } from '../input/autoshift';
import { gameOver } from './game';
import { refreshLanding } from './landing';
import { steer } from '../features/boss-effects';

export function makePiece() {
  if (!game.bag.length) game.bag = shuffle([0, 1, 2, 3, 4, 5, 6]);
  run.made++;
  const t = hasRelic('stick') && run.made % 5 === 0 ? 0 : game.bag.pop()!;
  let mark = -1; // радужная клетка: примерно одна фигура из десяти
  if (++game.rainbowDry * 0.015 * (1 + perk('star')) > dice()) {
    game.rainbowDry = 0;
    mark = randomInt(0, 3);
  }
  return createPiece(t, mark, rollElement());
}

// element: null или 'ice', 'sand', 'lava', см. features/elements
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

// hold: один раз на фигуру
export function holdPiece() {
  if (
    !game.canHold ||
    game.piece.tnt ||
    game.piece.prank === 'giant' ||
    hasCurse('lock') ||
    floorCurse('hold')
  )
    return;
  const h = game.held;
  game.held = { t: game.piece.t, mark: game.piece.mark, el: game.piece.el };
  game.fallTime = 0;
  if (h === null) spawnPiece();
  else {
    cutDas();
    game.piece = createPiece(h.t, h.mark, h.el);
    if (collides(game.piece.m, game.piece.x, game.piece.y)) gameOver();
  }
  game.canHold = false;
}

// поворот на 180: в SRS его нет, поэтому свой короткий набор смещений
export function rotate180() {
  if (game.piece.t === 1 || game.piece.tnt) return;
  const m = game.piece.m.map(r => [...r].reverse()).reverse();
  for (const [dx, dy] of [
    [0, 0],
    [0, -1],
    [1, 0],
    [-1, 0],
    [0, 1],
  ])
    if (!collides(m, game.piece.x + dx, game.piece.y + dy)) {
      game.piece.m = m;
      game.piece.x += dx;
      game.piece.y += dy;
      game.piece.s = (game.piece.s + 2) % 4;
      game.lastSpin = true;
      refreshLanding();
      cutDas();
      return;
    }
}

// если поле сдвинулось под фигурой, чуть переставить её
export function unstick() {
  for (const d of [0, 1, -1, -2, 2, -3])
    if (!collides(game.piece.m, game.piece.x, game.piece.y + d)) {
      game.piece.y += d;
      return;
    }
}

export function movePiece(side: number) {
  const dx = steer(side);
  do {
    if (collides(game.piece.m, game.piece.x + dx, game.piece.y)) return;
    game.piece.x += dx;
    game.lastSpin = false;
    refreshLanding();
  } while (boss.slippery || game.piece.el === 'ice'); // после банана фигура скользит до упора, лёд всегда
}

export function rotatePiece(dir: number) {
  if (game.piece.t === 1 || game.piece.tnt) return;
  const n = game.piece.m.length;
  const m = game.piece.m.map((r, y) =>
    r.map((_, x) => (dir > 0 ? game.piece.m[n - 1 - x][y] : game.piece.m[x][n - 1 - y])),
  );
  const table = game.piece.t === 0 ? KICKS_I : KICKS,
    to = (game.piece.s + dir + 4) % 4;
  // поворот против часовой = обратные смещения соответствующего поворота по часовой
  const tests = dir > 0 ? table[game.piece.s] : table[to].map(([x, y]) => [-x, -y]);
  for (const [dx, dy] of tests)
    if (!collides(m, game.piece.x + dx, game.piece.y + dy)) {
      game.piece.m = m;
      game.piece.x += dx;
      game.piece.y += dy;
      game.piece.s = to;
      game.lastSpin = true;
      refreshLanding();
      cutDas();
      return;
    }
}
