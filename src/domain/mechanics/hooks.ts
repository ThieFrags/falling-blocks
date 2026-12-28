/** что механики делают в каждой точке движка и в каком порядке */
import type { EngineHooks } from '../engine/hooks';
import { BOSS_DAMAGE } from '../content/bosses';
import { emit } from '../events/events';
import { boss, game, quiz, run } from '../state/state';
import { perk } from '../rules/perks';
import { collides } from '../engine/pieces';
import { achieve } from './achievements';
import { rememberMove } from './blueprints';
import { explodeTnt, furyBlast } from './bonuses';
import { damageBoss, onBossPiece } from './boss';
import { catchFish } from './cat';
import { meltLava, rollElement, settleSand } from './elements';
import { gainFury } from './fury';
import { gameOver } from './match';
import { scoreMove } from './moves';
import { dressPiece, settlePrank, shrinkGiant } from './pranks';
import { closeQuiz, rollQuizLock } from './quiz';
import { gainResources } from './stock';
import { growAcorn, smashJunk, trophyTnt } from './trophies';

// Порядок строк здесь это порядок событий в игре: переставишь, и партия пойдёт иначе (поймает replay).
export const mechanics: EngineHooks = {
  rollElement,

  beforeSpawn() {
    if (game.state === 'quiz') closeQuiz(); // фигура упала, пока решали
    onBossPiece();
  },

  pieceSpawned() {
    // квадрат не крутится, на нём замок не бросаем
    quiz.locked = quiz.enabled && game.pieces > 3 && game.piece.t !== 1 && rollQuizLock();
    dressPiece();
    if (game.piece.prank === 'giant' && collides(game.piece.m, game.piece.x, game.piece.y)) shrinkGiant();
    trophyTnt();
  },

  pieceSlammed: smashJunk,
  tntLanded: explodeTnt,
  beforeLock: rememberMove,

  pieceLocked(placed) {
    if (run.furyLeft > 0) furyBlast();
    else if (game.piece.el === 'lava') meltLava();
    settleSand();
    settlePrank(placed);
  },

  rowsCleared(rows, bombs, heavy) {
    gainResources(rows * (3 + perk('pockets')));
    gainFury(rows * 9);
    if (bombs) {
      boss.bombLeft = 0;
      emit('bonus', 'Бомба рванула в босса!');
    }
    damageBoss(BOSS_DAMAGE.rows[Math.min(rows, 4)] * heavy + bombs * BOSS_DAMAGE.bomb);
  },

  rainbowBurned: cells => damageBoss(cells * BOSS_DAMAGE.rainbow),

  clusterBurned(cells, chain, paint) {
    if (chain === 2) achieve('chain');
    damageBoss(cells * BOSS_DAMAGE.cluster * paint);
    gainResources(3 + 2 * perk('fuse'));
    gainFury(cells * 1.6);
    run.smashed += cells;
  },

  moveFinished(spin) {
    scoreMove(spin, game.cleared);
    growAcorn();
    if (run.active) catchFish();
  },

  toppedOut: gameOver,
};
