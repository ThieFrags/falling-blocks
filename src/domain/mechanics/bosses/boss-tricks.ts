/** приёмы боссов: здоровье дошло до засечки, и босс вешает пакость */
import type { BossKey, TrickKind } from '../../types';
import { randomInt, shuffle } from '../../common/random';
import { keys } from '../../common/utils';
import { BOSS_THROW } from '../../config/modes/boss-fight';
import { BOSS_TRICK, PIECE_SWAP } from '../../config/modes/boss-tricks';
import { BOSSES } from '../../content/bosses';
import { emit } from '../../events/events';
import { boss, game } from '../../state/state';
import { bossTricks, ghosts, hasCurse, notchShares } from '../../rules/boss';
import { floorCurse } from '../../rules/perks';
import { createPiece } from '../../engine/pieces';
import { umbrellaBlocks } from '../field/garbage';
import { landItem } from './boss-effects';

// новый бой: ни одна засечка не пройдена
export const freshTricks = () => ({
  notchesPassed: 0,
  tricksDue: 0,
  trick: null,
  trickRest: 0,
  lastTrick: null,
  swap: null,
});

// После удара. Каждая засечка даёт один приём, даже если босс потом вылечился
export function passNotches() {
  const passed = notchShares().filter(share => boss.hp <= boss.maxHp * share).length;
  if (passed <= boss.notchesPassed) return;
  boss.tricksDue += passed - boss.notchesPassed;
  boss.notchesPassed = passed;
}

// приём другого босса в «Сговоре»; подмену умеет только Гад
export const stolenTrick = (key: BossKey) =>
  shuffle(
    keys(BOSSES)
      .filter(k => k !== key)
      .flatMap(k => BOSSES[k].tricks)
      .filter(k => k !== 'swap' && !BOSSES[key].tricks.includes(k)),
  )[0];

export function tickTricks(dt: number) {
  if (boss.dying) return;
  if (boss.swap) {
    tickSwap(boss.swap, dt);
    return;
  }
  if (boss.trick) {
    const before = boss.trick.left;
    boss.trick.left -= dt;
    if (before > BOSS_THROW.windupMs && boss.trick.left <= BOSS_THROW.windupMs) emit('bossMood', 'windup');
    if (boss.trick.left <= 0) castTrick(boss.trick.kind);
    return;
  }
  boss.trickRest = Math.max(0, boss.trickRest - dt);
  if (boss.tricksDue && !boss.trickRest && !ghosts().length) prepareTrick(); // засечки Короля тратит армия павших
}

// то, что ещё действует, второй раз не вешаем
function canUse(kind: TrickKind) {
  if (kind === 'swap') return !!swapTarget();
  return kind === 'banana' ? !boss.slippery : !hasCurse(kind);
}

function prepareTrick() {
  const usable = bossTricks().filter(canUse),
    fresh = usable.filter(k => k !== boss.lastTrick),
    pool = fresh.length ? fresh : usable;
  if (!pool.length) return; // всё ещё действует: подождём
  const kind = pool[randomInt(0, pool.length - 1)];
  boss.tricksDue--;
  boss.lastTrick = kind;
  emit('sound', 'prank');
  // у подмены своё предупреждение: метка на фигуре
  if (kind === 'swap') castTrick(kind);
  else boss.trick = { kind, left: BOSS_TRICK.warningMs };
}

function castTrick(kind: TrickKind) {
  boss.trick = null;
  boss.trickRest = BOSS_TRICK.restMs;
  if (umbrellaBlocks()) return;
  if (kind === 'swap') {
    markPiece();
    return;
  }
  emit('bossMood', 'laugh');
  landItem(kind, 0); // приёму столбец не важен
}

// Какую фигуру в «Дальше» портить. Очередь закрыта пчёлами или проклятием: предупреждения не видно, поэтому никакую
function swapTarget() {
  if (hasCurse('hive') || floorCurse('blind')) return null;
  const { fromPlace, toPlace, favourites } = PIECE_SWAP,
    near = game.queue.slice(fromPlace, toPlace + 1).filter(p => !p.prank && !p.isBoxed),
    shape = favourites.find(t => near.some(p => p.t === t));
  return near.find(p => p.t === shape) ?? null;
}

function markPiece() {
  boss.swap = { piece: swapTarget()!, left: PIECE_SWAP.warningMs, isDone: false };
  emit('bonus', 'Гад метит фигуру!');
}

// Гад подменяет удобную фигуру в «Дальше». Помеченную можно спасти: вывести на поле раньше
function tickSwap(swap: NonNullable<typeof boss.swap>, dt: number) {
  swap.left -= dt;
  if (swap.isDone) {
    if (swap.left <= 0) boss.swap = null;
    return;
  }
  const place = game.queue.indexOf(swap.piece);
  if (place < 0) {
    if (game.piece === swap.piece) emit('bonus', 'Фигура спасена!');
    boss.swap = null;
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
