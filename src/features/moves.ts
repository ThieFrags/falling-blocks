/** T-spin и комбо */
import { game, run } from '../core/state';
import { achieve } from './achievements';
import { showBonus } from '../ui/messages';
import { damageBoss } from './boss';
import { gainFury } from './fury';
import { hasRelic, perk, hasTrophy } from './perks';
import { burnBottomRows } from './run';

// T-spin и комбо: работают во всех режимах.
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

// после фиксации фигуры; cleared: сколько рядов и взрывов она принесла
export function scoreMove(spin: boolean, cleared: number) {
  // особый ход для комнаты «Разминка»: два ряда или взрыв с рядом, T-spin, комбо
  if (
    run.goal &&
    run.type === 'combo' &&
    (cleared > 1 || game.blasted || (cleared && (spin || game.combo > 0)))
  )
    run.goal.done = (run.goal.done ?? 0) + 1;
  if (spin && cleared) {
    achieve('spin');
    game.score += 400 * cleared * game.level;
    showBonus('T-spin!' + (cleared > 1 ? ' ×' + cleared : ''));
    damageBoss(18);
    gainFury(15);
    if (hasRelic('spinner')) burnBottomRows(1);
  }
  if (!cleared) {
    if (++game.dryMoves > perk('rhythm')) game.combo = 0;
    return;
  }
  game.dryMoves = 0;
  if (++game.combo < 2) return;
  if (game.combo === 5) achieve('combo');
  if (game.combo > 3 && hasRelic('runup')) burnBottomRows(1);
  game.score += 50 * game.combo * game.level;
  damageBoss(game.combo * 2);
  gainFury(game.combo * (hasTrophy('monkey') ? 9 : 3));
  if (!spin) showBonus('Комбо ×' + game.combo);
}
