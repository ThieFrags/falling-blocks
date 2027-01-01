/** очки за T-spin и комбо */
import { ACHIEVEMENT_GOALS } from '../../config/shared/achievement-goals';
import { PIECE } from '../../config/shared/piece-shapes';
import { COMBO_FROM_MOVES, SCORE_POINTS } from '../../config/shared/score-points';
import { BOSS_DAMAGE } from '../../config/modes/boss-fight';
import { FURY_GAIN } from '../../config/modes/rogue-fury';
import { RELICS_POWER, TROPHIES_POWER, UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { game, run } from '../../state/state';
import { isPure } from '../../rules/mode';
import { stickCombo } from '../../rules/fusions';
import { hasRelic, hasTrophy, perk } from '../../rules/perks';
import { achieve } from './achievements';
import { damageBoss } from '../bosses/boss';
import { gainFury } from '../tools/fury';
import { burnBottomRows } from '../field/garbage';

// после фиксации фигуры; cleared: сколько рядов и взрывов она принесла
export function scoreMove(spin: boolean, cleared: number) {
  if (isPure()) return; // там очки только за ряды и сброс
  // особый ход для комнаты «Разминка»: два ряда или взрыв с рядом, T-spin, комбо
  if (
    run.goal &&
    run.type === 'combo' &&
    (cleared > 1 || game.blasted || (cleared && (spin || game.combo > 0)))
  )
    run.goal.done = (run.goal.done ?? 0) + 1;
  if (spin && cleared) {
    achieve('spin');
    game.score += SCORE_POINTS.tSpinPerRow * cleared * game.level;
    emit('bonus', 'T-spin!' + (cleared > 1 ? ' ×' + cleared : ''));
    damageBoss(BOSS_DAMAGE.tSpin);
    gainFury(FURY_GAIN.tSpin);
    if (hasRelic('spinner')) burnBottomRows(1);
  }
  const bonusCombo = stickCombo(game.piece.t === PIECE.I);
  game.combo += bonusCombo;
  if (!cleared) {
    if (!bonusCombo && ++game.dryMoves > UPGRADES_POWER.rhythm.emptyPieces * perk('rhythm')) game.combo = 0;
    return;
  }
  game.dryMoves = 0;
  if (++game.combo < COMBO_FROM_MOVES) return;
  if (game.combo >= ACHIEVEMENT_GOALS.comboMoves) achieve('combo');
  if (game.combo >= RELICS_POWER.runup.fromCombo && hasRelic('runup')) burnBottomRows(1);
  game.score += SCORE_POINTS.comboPerMove * game.combo * game.level;
  damageBoss(game.combo * BOSS_DAMAGE.comboPerMove);
  gainFury(game.combo * FURY_GAIN.perComboMove * (hasTrophy('monkey') ? TROPHIES_POWER.monkey.comboFury : 1));
  if (!spin) emit('bonus', 'Комбо ×' + game.combo);
}
