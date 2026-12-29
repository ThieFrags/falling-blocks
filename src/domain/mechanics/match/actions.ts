/** одно действие игрока */
import type { Action } from '../../types';
import { SCORE_POINTS } from '../../config/shared/score-points';
import { isToolKey } from '../../config/shared/tool-prices';
import { boss, game } from '../../state/state';
import { isLocked } from '../../rules/quiz';
import { isRhythm } from '../../rules/rhythm';
import { fallStep } from '../../engine/landing';
import { holdPiece, slamPiece, stepDown } from '../../engine/lock';
import { movePiece, rotate180, rotatePiece } from '../../engine/movement';
import { openQuiz } from '../questions/quiz';
import { applyTool } from '../tools/tools';

// одно действие игрока: из клавиатуры или после верного ответа
export function performAction(a: Action) {
  if (game.state !== 'play' || boss.dying) return;
  // пока на фигуре замок: ни повернуть, ни уронить, ни отложить без ответа
  if (isLocked() && ['rot', 'ccw', 'half', 'drop', 'down', 'hold'].includes(a)) {
    openQuiz(a);
    return;
  }
  if (isToolKey(a)) {
    applyTool(a, true);
    return;
  }
  if (a === 'left') movePiece(-1);
  else if (a === 'right') movePiece(1);
  else if (a === 'rot') rotatePiece(1);
  else if (a === 'ccw') rotatePiece(-1);
  else if (a === 'half') rotate180();
  else if (a === 'hold') holdPiece();
  else if (a === 'down') {
    if (isRhythm() ? stepDown() : fallStep()) game.score += SCORE_POINTS.softDropPerCell; // фиксирует время на опоре или бит, а не ↓
    game.fallTime = 0;
  } else if (a === 'drop') slamPiece(SCORE_POINTS.hardDropPerCell);
}
