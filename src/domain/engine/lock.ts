/** фиксация фигуры и выход новой */
import type { Point } from '../types';
import { isColor } from '../config/rules';
import { emit } from '../events/events';
import { game, input, landing, rhythm } from '../state/state';
import { hasCurse } from '../rules/boss';
import { floorCurse } from '../rules/perks';
import { isRhythm } from '../rules/rhythm';
import { topRow } from './board';
import { hooks } from './hooks';
import { fallStep, isLanded, lockDelay, syncLanding } from './landing';
import { cutDas, isTspin } from './movement';
import { collides, createPiece, makePiece } from './pieces';
import { resolve } from './resolve';

export function lockPiece() {
  game.fallTime = 0;
  game.cleared = 0;
  game.blasted = false;
  if (game.piece.tnt) {
    hooks.tntLanded();
    resolve();
    spawnPiece();
    return;
  }
  hooks.beforeLock();
  const spin = isTspin();
  const placed: Point[] = []; // куда легли клетки
  let above = false,
    target = '';
  // радужная клетка запоминает цвет блока, на который упала
  game.piece.m.forEach((r, j) =>
    r.forEach((v, i) => {
      if (v !== 2) return;
      for (let k = game.piece.y + j + 1; k < 20; k++) {
        const c = game.grid[k]?.[game.piece.x + i];
        if (c) {
          if (isColor(c)) target = c;
          break;
        }
      }
    }),
  );
  game.piece.m.forEach((r, j) =>
    r.forEach((v, i) => {
      if (!v) return;
      if (game.piece.y + j < 0) above = true;
      else {
        game.grid[game.piece.y + j][game.piece.x + i] = v === 2 ? 'rb' + target : game.piece.c;
        placed.push([game.piece.x + i, game.piece.y + j]);
      }
    }),
  );
  hooks.pieceLocked(placed);
  resolve();
  hooks.moveFinished(spin);
  if (above && topRow() < 1) hooks.toppedOut();
  if (game.state !== 'over') spawnPiece(); // в забеге сердце могло спасти: дальше новая фигура
}

// шаг вниз, а на опоре сразу фиксация: так падает фигура в ритме
export function stepDown() {
  if (fallStep()) return true;
  lockPiece();
  return false;
}

export function spawnPiece() {
  hooks.beforeSpawn();
  game.pieces++;
  game.canHold = true;
  cutDas();
  if (isRhythm()) {
    // в ритме удержание на новую фигуру не переходит
    input.dirs = [];
    input.soft = false;
    rhythm.lockAt = null;
  }
  game.piece = game.queue.shift()!;
  while (game.queue.length < 5) game.queue.push(makePiece());
  game.lastSpin = false;
  hooks.pieceSpawned();
  if (collides(game.piece.m, game.piece.x, game.piece.y)) hooks.toppedOut();
}

// уронить фигуру до упора и закрепить
export function slamPiece(pointsPerCell = 0) {
  const from = game.piece.y;
  while (!collides(game.piece.m, game.piece.x, game.piece.y + 1)) game.piece.y++;
  if (game.piece.y > from) game.lastSpin = false;
  if (game.piece.y - from >= 8) hooks.pieceSlammed();
  game.score += (game.piece.y - from) * pointsPerCell; // до фиксации: она может закончить игру
  emit('pieceSlammed', { m: game.piece.m, x: game.piece.x, from, to: game.piece.y });
  lockPiece();
}

// true, если фигура стоит; в ритме фиксирует бит, поэтому там этот счёт не нужен
export function tickLanding(dt: number) {
  syncLanding();
  if (!isLanded()) return false;
  landing.time += dt;
  if (landing.time >= lockDelay()) lockPiece();
  return true;
}

// hold: один раз на фигуру
export function holdPiece() {
  if (
    !game.canHold ||
    game.piece.tnt ||
    game.piece.prank === 'giant' ||
    hasCurse('lock') ||
    floorCurse('hold')
  )
    return;
  const h = game.held;
  game.held = { t: game.piece.t, mark: game.piece.mark, el: game.piece.el };
  game.fallTime = 0;
  if (h === null) spawnPiece();
  else {
    cutDas();
    game.piece = createPiece(h.t, h.mark, h.el);
    if (collides(game.piece.m, game.piece.x, game.piece.y)) hooks.toppedOut();
  }
  game.canHold = false;
}
