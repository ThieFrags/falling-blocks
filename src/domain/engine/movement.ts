/** сдвиги и повороты фигуры */
import { KICKS, KICKS_I } from '../config/rules';
import { boss, game, input, settings } from '../state/state';
import { steer } from '../rules/boss';
import { refreshLanding } from './landing';
import { collides } from './pieces';

// DCD: пауза заряженного DAS после поворота или появления новой фигуры
export function cutDas() {
  if (input.dirs.length && input.dasTime >= settings.das) input.dasPause = settings.dcd;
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

// T-spin: последним действием был поворот, и заняты три угла из четырёх вокруг центра T.
export function isTspin() {
  const p = game.piece;
  if (p.t !== 2 || !game.lastSpin) return false;
  const corners = [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ].filter(([a, b]) => {
    const x = p.x + a,
      y = p.y + b;
    return x < 0 || x > 9 || y > 19 || (y >= 0 && game.grid[y][x]);
  });
  return corners.length >= 3;
}
