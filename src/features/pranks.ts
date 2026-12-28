/** пьяная и гигантская фигуры, желе */
import type { Piece, Point } from '../types';
import { prank, game, run, landing, input } from '../core/state';
import { dice, random, randomInt, shuffle } from '../core/random';
import { resources, keys } from '../core/utils';
import { PRANK_EVERY, PRANKS, PRANK_WARNING } from '../data/pranks';
import { prankSound } from '../audio/effects';
import { difficulty } from './difficulty';
import { hasRelic } from './perks';
import { createPiece, rotatePiece, movePiece } from '../engine/pieces';
import { showBonus } from '../ui/messages';
import { drawGame } from '../render/board';
import { gainResources } from './tools';
import { achieve } from './achievements';

// Пакости с фигурами: предупреждение, потом одна или несколько странных фигур. Описания в data/pranks.
export function resetPranks() {
  Object.assign(prank, { next: null, warn: 0, kind: null, left: 0, wait: random(...PRANK_EVERY) });
}

export function startPrank(kind = shuffle(keys(PRANKS))[0]) {
  if (prank.next || prank.left) return;
  Object.assign(prank, { next: kind, warn: PRANK_WARNING });
  prankSound();
}

export function tickPranks(dt: number) {
  const pace = difficulty().prankPace ?? 1;
  if (prank.next && (prank.warn -= dt) <= 0) {
    Object.assign(prank, { kind: prank.next, left: PRANKS[prank.next].pieces, next: null });
    if (prank.kind === 'giant') game.queue[0] = giantPiece(game.queue[0]); // видно в «Дальше»
  }
  if (run.active && run.phase === 'room' && (run.floor > 1 || pace < 1) && (prank.wait -= dt) <= 0) {
    prank.wait = random(...PRANK_EVERY) * pace;
    startPrank();
  }
  if (game.piece.prank === 'drunk') stagger(dt);
}

// новая фигура выходит на поле
export function dressPiece() {
  if (game.piece.tnt) return;
  if (!prank.left) {
    if (hasRelic('friend') && run.made % 7 === 0) game.piece.prank = 'jelly';
    return;
  }
  prank.left--;
  if (prank.kind !== 'giant') game.piece.prank = prank.kind;
}

// фигура вдвое больше; палку заменяем: она заняла бы почти всё поле
export function giantPiece(piece: Piece): Piece {
  const t = piece.t > 0 ? piece.t : randomInt(1, 6),
    big = createPiece(t).m.flatMap(r => [0, 1].map(() => r.flatMap(v => [v, v])));
  return {
    m: big,
    t,
    mark: -1,
    el: null,
    s: 0,
    c: 'stone',
    prank: 'giant',
    x: (10 - big[0].length) >> 1,
    y: 0,
  };
}

// не влезла: сдувается до обычной
export function shrinkGiant() {
  game.piece = createPiece(game.piece.t);
  showBonus('Гигант не влез и сдулся');
}

// пьяную качает вбок, а каждый третий раз она доворачивается; время на опоре от этого не растёт
export function stagger(dt: number) {
  if ((prank.sway = (prank.sway || 0) + dt) < 850) return;
  prank.sway = 0;
  prank.steps = (prank.steps || 0) + 1;
  const { time, moves } = landing,
    { dirs } = input;
  if (prank.steps % 3 === 0) rotatePiece(dice() < 0.5 ? 1 : -1);
  else movePiece(dice() < 0.5 ? 1 : -1);
  Object.assign(landing, { time, moves });
  input.dirs = dirs;
  drawGame();
}

// после фиксации: желе проваливается в самые глубокие пустоты своих столбцов
export function settlePrank(cells: Point[]) {
  const { prank: kind } = game.piece;
  if (kind === 'giant') {
    gainResources(PRANKS.giant.reward!);
    showBonus('Гигант уложен! Плюс ' + resources(PRANKS.giant.reward!));
  }
  if (kind !== 'jelly') return;
  let filled = 0;
  for (const [x, y] of cells.sort((a, b) => b[1] - a[1])) {
    let to = 19;
    while (to > y && game.grid[to][x]) to--;
    if (to <= y) continue;
    if (game.grid.slice(y + 1, to).some(r => r[x])) filled++;
    game.grid[to][x] = game.grid[y][x];
    game.grid[y][x] = null;
  }
  if (filled > 1) achieve('jelly');
  if (filled) showBonus('Желе затекло в пустоты: ' + filled);
}
