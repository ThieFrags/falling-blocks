/** что механики делают в каждой точке движка и в каком порядке */
import { ACHIEVEMENT_GOALS } from '../../config/shared/achievement-goals';
import { PIECE } from '../../config/shared/piece-shapes';
import { RESOURCE_INCOME } from '../../config/shared/resource-income';
import { BOSS_DAMAGE } from '../../config/modes/boss-fight';
import { QUIZ_LOCK } from '../../config/modes/quiz-questions';
import { FURY_GAIN } from '../../config/modes/rogue-fury';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import type { EngineHooks } from '../../engine/hooks';
import { emit } from '../../events/events';
import { boss, game, quiz, run } from '../../state/state';
import { hasCat, perkPower } from '../../rules/perks';
import { rainbowDamage } from '../../rules/fusions';
import { collides } from '../../engine/pieces';
import { achieve } from './achievements';
import { rememberMove } from '../tools/run-tools';
import { blastReward, explodeTnt, furyBlast, isFuryPiece } from '../tools/bonuses';
import { damageBoss, onBossPiece } from '../bosses/boss';
import {
  countTheftRows,
  markBox,
  markStone,
  openBox,
  petrifyPiece,
  shortCircuit,
} from '../bosses/boss-phases';
import { catchFish } from '../field/cat';
import { meltLava, rollElement, settleSand } from '../field/elements';
import { gainFury } from '../tools/fury';
import { gameOver } from './match';
import { scoreMove } from './moves';
import { dressPiece, settlePrank, shrinkGiant } from '../field/pranks';
import { closeQuiz, rollQuizLock } from '../questions/quiz';
import { noteSkip, punishSkip } from '../questions/skips';
import { gainResources } from '../tools/stock';
import { growAcorn, smashJunk, trophyTnt } from '../rewards/trophies';

// Порядок строк здесь это порядок событий в игре: переставишь, и партия пойдёт иначе (поймает replay).
export const mechanics: EngineHooks = {
  rollElement,

  beforeSpawn() {
    if (game.state === 'quiz') closeQuiz(); // фигура упала, пока решали
    onBossPiece();
    punishSkip();
  },

  pieceSpawned() {
    quiz.isAsked = false; // у новой фигуры и вопрос новый
    // квадрат и закрытая коробка не крутятся, на них замок не бросаем
    quiz.locked =
      quiz.enabled &&
      game.pieces > QUIZ_LOCK.freePieces &&
      game.piece.t !== PIECE.O &&
      !game.piece.isBoxed &&
      rollQuizLock();
    dressPiece();
    if (game.piece.prank === 'giant' && collides(game.piece.m, game.piece.x, game.piece.y)) shrinkGiant();
    trophyTnt();
    markStone();
    markBox();
  },

  pieceSlammed: smashJunk,
  tntLanded() {
    explodeTnt();
    run.isRewound = false;
  },
  beforeLock() {
    rememberMove();
    openBox(); // уронили закрытой
  },

  pieceLocked(placed) {
    noteSkip();
    if (isFuryPiece()) furyBlast();
    else if (game.piece.el === 'lava') meltLava();
    settleSand();
    settlePrank(placed);
    petrifyPiece(placed);
  },

  rowsCleared(rows, bombs, heavy) {
    gainResources(
      rows * RESOURCE_INCOME.perRow,
      rows * perkPower('pockets', UPGRADES_POWER.pockets.resourcesPerRow),
    );
    gainFury(rows * FURY_GAIN.perRow);
    if (bombs) {
      boss.bombLeft = 0;
      emit('bonus', 'Бомба рванула в босса!');
    }
    countTheftRows(rows);
    const damage = BOSS_DAMAGE.rows[Math.min(rows, BOSS_DAMAGE.rows.length - 1)];
    damageBoss(damage * heavy + bombs * BOSS_DAMAGE.bomb);
  },

  rainbowBurned: cells => damageBoss(cells * rainbowDamage()),

  clusterBurned(cells, chain, paint) {
    if (chain === ACHIEVEMENT_GOALS.chainBlasts) achieve('chain');
    damageBoss(cells * BOSS_DAMAGE.clusterPerCell * paint);
    gainResources(RESOURCE_INCOME.perColorBlast, blastReward(cells));
    gainFury(cells * FURY_GAIN.perBlastCell);
    run.smashed += cells;
  },

  moveFinished(spin) {
    scoreMove(spin, game.cleared);
    growAcorn();
    if (run.active && hasCat()) catchFish();
    run.isRewound = false;
    run.quietPieces++;
  },

  beforeHold: () => openBox(true),
  pieceHeld: () => shortCircuit('hold'),

  toppedOut: gameOver,
};
