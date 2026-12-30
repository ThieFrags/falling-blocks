/** сдвиги и повороты фигуры */
import { LAST_COLUMN, LAST_ROW } from '../config/shared/board-size';
import {
  KICKS,
  KICKS_HALF_TURN,
  KICKS_I,
  PIECE,
  T_SPIN_CORNERS,
  UNSTICK_ROWS,
} from '../config/shared/piece-shapes';
import { boss, game, input, settings } from '../state/state';
import { steer } from '../rules/boss';
import { refreshLanding } from './landing';
import { collides } from './pieces';

const TURNS = 4; // поворотов в полном круге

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

// квадрату поворот не нужен, а закрытую коробку не повернуть
const canRotate = () => game.piece.t !== PIECE.O && !game.piece.tnt && !game.piece.isBoxed;

export function rotatePiece(dir: number) {
  if (!canRotate()) return;
  const n = game.piece.m.length;
  const m = game.piece.m.map((r, y) =>
    r.map((_, x) => (dir > 0 ? game.piece.m[n - 1 - x][y] : game.piece.m[x][n - 1 - y])),
  );
  const table = game.piece.t === PIECE.I ? KICKS_I : KICKS,
    to = (game.piece.s + dir + TURNS) % TURNS;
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

// поворот на 180
export function rotate180() {
  if (!canRotate()) return;
  const m = game.piece.m.map(r => [...r].reverse()).reverse();
  for (const [dx, dy] of KICKS_HALF_TURN)
    if (!collides(m, game.piece.x + dx, game.piece.y + dy)) {
      game.piece.m = m;
      game.piece.x += dx;
      game.piece.y += dy;
      game.piece.s = (game.piece.s + TURNS / 2) % TURNS;
      game.lastSpin = true;
      refreshLanding();
      cutDas();
      return;
    }
}

// если поле сдвинулось под фигурой, чуть переставить её
export function unstick() {
  for (const d of UNSTICK_ROWS)
    if (!collides(game.piece.m, game.piece.x, game.piece.y + d)) {
      game.piece.y += d;
      return;
    }
}

// T-spin: последним действием был поворот, и заняты три угла из четырёх вокруг центра T.
export function isTspin() {
  const p = game.piece;
  if (p.t !== PIECE.T || !game.lastSpin) return false;
  const corners = [
    [0, 0],
    [2, 0],
    [0, 2],
    [2, 2],
  ].filter(([a, b]) => {
    const x = p.x + a,
      y = p.y + b;
    return x < 0 || x > LAST_COLUMN || y > LAST_ROW || (y >= 0 && game.grid[y][x]);
  });
  return corners.length >= T_SPIN_CORNERS;
}
