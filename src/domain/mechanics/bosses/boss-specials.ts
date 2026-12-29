/** особые атаки боссов на половине здоровья */
import type { BossKey } from '../../types';
import { randomInt } from '../../common/random';
import { PIECE_SWAP, SPECIAL_ATTACK } from '../../config/modes/boss-specials';
import { emit } from '../../events/events';
import { boss, game } from '../../state/state';
import { bossLevel, hasCurse, isWounded } from '../../rules/boss';
import { floorCurse } from '../../rules/perks';
import { createPiece } from '../../engine/pieces';

// Описания атак в content/bosses, поле special. Босса без своей атаки здесь нет.
const SPECIALS: Partial<Record<BossKey, (dt: number) => void>> = { clown: tickSwap };

// новый бой: атаки ещё не было
export const freshSpecial = () => ({ specialIn: SPECIAL_ATTACK.firstPauseMs, swap: null });

export function tickSpecial(dt: number) {
  if (boss.key && !boss.dying) SPECIALS[boss.key]?.(dt);
}

function rest() {
  boss.swap = null;
  boss.specialIn = SPECIAL_ATTACK.pauseMs * bossLevel().pace;
}

// Гад подменяет удобную фигуру в «Дальше». Помеченную можно спасти: вывести на поле раньше
function tickSwap(dt: number) {
  const { swap } = boss;
  if (!swap) {
    if (isWounded() && (boss.specialIn -= dt) <= 0) markPiece();
    return;
  }
  swap.left -= dt;
  if (swap.isDone) {
    if (swap.left <= 0) rest();
    return;
  }
  const place = game.queue.indexOf(swap.piece);
  if (place < 0) {
    if (game.piece === swap.piece) emit('bonus', 'Фигура спасена!');
    rest();
    return;
  }
  if (swap.left > 0) return;
  const { zigzags, flashMs } = PIECE_SWAP,
    { mark, el } = swap.piece;
  const piece = createPiece(zigzags[randomInt(0, zigzags.length - 1)], mark, el);
  game.queue[place] = piece;
  boss.swap = { piece, left: flashMs, isDone: true };
  emit('bonus', 'Гад подменил фигуру!');
  emit('bossMood', 'laugh');
}

function markPiece() {
  const { fromPlace, toPlace, favourites, warningMs } = PIECE_SWAP;
  // очередь закрыта пчёлами или проклятием: предупреждения не видно, поэтому ждём
  const isHidden = hasCurse('hive') || floorCurse('blind');
  const near = isHidden ? [] : game.queue.slice(fromPlace, toPlace + 1).filter(p => !p.prank);
  const shape = favourites.find(t => near.some(p => p.t === t));
  const piece = near.find(p => p.t === shape);
  if (!piece) {
    boss.specialIn = SPECIAL_ATTACK.retryMs;
    return;
  }
  boss.swap = { piece, left: warningMs, isDone: false };
  emit('bonus', 'Гад метит фигуру!');
  emit('sound', 'prank');
}
