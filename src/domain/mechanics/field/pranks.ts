/** пьяная и гигантская фигуры, желе */
import type { Piece, Point } from '../../types';
import { coin, random, randomInt, shuffle } from '../../common/random';
import { keys, resources } from '../../common/utils';
import { ACHIEVEMENT_GOALS } from '../../config/shared/achievement-goals';
import { BOARD_COLUMNS, LAST_ROW } from '../../config/shared/board-size';
import { SHAPES } from '../../config/shared/piece-shapes';
import { PRANKS_POWER, PRANK_TIMING } from '../../config/modes/rogue-pranks';
import { RELICS_POWER } from '../../config/modes/rogue-upgrades';
import { runIncome } from '../../content/cards';
import { PRANKS } from '../../content/pranks';
import { emit } from '../../events/events';
import { game, input, landing, prank, run } from '../../state/state';
import { difficulty } from '../../rules/difficulty';
import { hasRelic } from '../../rules/perks';
import { movePiece, rotatePiece } from '../../engine/movement';
import { createPiece } from '../../engine/pieces';
import { achieve } from '../match/achievements';
import { gainResources } from '../tools/stock';

// Пакости с фигурами: предупреждение, потом одна или несколько странных фигур. Описания в content/pranks.
const randomPause = () => random(PRANK_TIMING.minPauseMs, PRANK_TIMING.maxPauseMs);

export function resetPranks() {
  Object.assign(prank, { next: null, warn: 0, kind: null, left: 0, wait: randomPause() });
}

export function startPrank(kind = shuffle(keys(PRANKS))[0]) {
  if (prank.next || prank.left) return;
  Object.assign(prank, { next: kind, warn: PRANK_TIMING.warningMs });
  emit('sound', 'prank');
}

export function tickPranks(dt: number) {
  const pace = difficulty().prankPace ?? 1;
  if (prank.next && (prank.warn -= dt) <= 0) {
    Object.assign(prank, { kind: prank.next, left: PRANKS[prank.next].pieces, next: null });
    if (prank.kind === 'giant') {
      const at = game.queue.findIndex(p => !p.isBoxed); // закрытую коробку не трогает
      game.queue[at] = giantPiece(game.queue[at]); // видно в «Дальше»
    }
  }
  if (
    run.active &&
    run.phase === 'room' &&
    (run.floor >= PRANK_TIMING.fromFloor || pace < 1) &&
    (prank.wait -= dt) <= 0
  ) {
    prank.wait = randomPause() * pace;
    startPrank();
  }
  if (game.piece.prank === 'drunk') stagger(dt);
}

// новая фигура выходит на поле
export function dressPiece() {
  if (game.piece.tnt) return;
  if (!prank.left) {
    if (hasRelic('friend') && run.made % RELICS_POWER.friend.every === 0) game.piece.prank = 'jelly';
    return;
  }
  prank.left--;
  if (prank.kind !== 'giant') game.piece.prank = prank.kind;
}

// фигура вдвое больше; палку заменяем: она заняла бы почти всё поле
export function giantPiece(piece: Piece): Piece {
  const t = piece.t > 0 ? piece.t : randomInt(1, SHAPES.length - 1),
    big = createPiece(t).m.flatMap(r => [0, 1].map(() => r.flatMap(v => [v, v])));
  return {
    m: big,
    t,
    mark: -1,
    el: null,
    s: 0,
    c: 'stone',
    prank: 'giant',
    x: (BOARD_COLUMNS - big[0].length) >> 1,
    y: 0,
  };
}

// не влезла: сдувается до обычной
export function shrinkGiant() {
  game.piece = createPiece(game.piece.t);
  emit('bonus', 'Гигант не влез и сдулся');
}

// пьяную качает вбок, а каждый третий раз она доворачивается; время на опоре от этого не растёт
export function stagger(dt: number) {
  if ((prank.sway = (prank.sway || 0) + dt) < PRANKS_POWER.drunk.swayMs) return;
  prank.sway = 0;
  prank.steps = (prank.steps || 0) + 1;
  const { time, moves } = landing,
    { dirs } = input;
  if (prank.steps % PRANKS_POWER.drunk.turnEvery === 0) rotatePiece(coin() ? 1 : -1);
  else movePiece(coin() ? 1 : -1);
  Object.assign(landing, { time, moves });
  input.dirs = dirs;
}

// после фиксации: желе проваливается в самые глубокие пустоты своих столбцов
export function settlePrank(cells: Point[]) {
  const { prank: kind } = game.piece;
  if (kind === 'giant') {
    gainResources(PRANKS.giant.reward!);
    emit('bonus', 'Гигант уложен! Плюс ' + resources(runIncome(PRANKS.giant.reward!)));
  }
  if (kind !== 'jelly') return;
  let filled = 0;
  for (const [x, y] of cells.sort((a, b) => b[1] - a[1])) {
    let to = LAST_ROW;
    while (to > y && game.grid[to][x]) to--;
    if (to <= y) continue;
    if (game.grid.slice(y + 1, to).some(r => r[x])) filled++;
    game.grid[to][x] = game.grid[y][x];
    game.grid[y][x] = null;
  }
  if (filled >= ACHIEVEMENT_GOALS.jellyHoles) achieve('jelly');
  if (filled) emit('bonus', 'Желе затекло в пустоты: ' + filled);
}
