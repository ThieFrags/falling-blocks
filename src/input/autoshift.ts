/** удержание: DAS, ARR, SDF, DCD */
import type { Action } from '../types';
import { input, settings, game } from '../core/state';
import { isFrozen } from '../fx/shows';
import { isRhythm, onBeat } from '../features/rhythm';
import { performAction } from '../engine/game';
import { movePiece, collides } from '../engine/pieces';
import { drawGame } from '../render/board';
import { isLocked, openQuiz } from '../features/quiz';
import { fallInterval } from '../features/difficulty';

// Удержание: DAS, ARR, SDF и DCD считаем сами, а не полагаемся на автоповтор системы.
// DCD: пауза заряженного DAS после поворота или появления новой фигуры
export function cutDas() {
  if (input.dirs.length && input.dasTime >= settings.das) input.dasPause = settings.dcd;
}

// at: когда нажали клавишу, для оценки в ритме
export function pressAction(a: Action, at?: number) {
  if (game.state !== 'play' || isFrozen()) return;
  if (isRhythm() && !onBeat(at)) return; // попал в бит: дальше удержание работает как обычно
  if (a === 'left' || a === 'right') {
    input.dirs = input.dirs.filter(d => d !== a);
    input.dirs.push(a);
    input.dasTime = 0;
    input.shifts = 0;
    input.dasPause = 0;
  }
  if (a === 'down') {
    input.soft = true;
    input.softTime = 0;
  }
  performAction(a);
}

export function releaseAction(a: Action | undefined) {
  if (a === 'down') input.soft = false;
  if (!a || !input.dirs.includes(a)) return;
  const top = input.dirs[input.dirs.length - 1] === a;
  input.dirs = input.dirs.filter(d => d !== a);
  if (top) {
    input.dasTime = 0;
    input.shifts = 0;
  }
}

export function autoShift(dt: number) {
  const a = input.dirs[input.dirs.length - 1];
  if (a && input.dasPause > 0) input.dasPause -= dt;
  else if (a) {
    input.dasTime += dt;
    if (input.dasTime >= settings.das) {
      if (settings.arr === 0) {
        for (let i = 0; i < 10; i++) movePiece(a === 'left' ? -1 : 1); // сразу до стены
        drawGame();
      } else
        for (
          const due = 1 + Math.floor((input.dasTime - settings.das) / settings.arr);
          input.shifts < due;
          input.shifts++
        )
          performAction(a);
    }
  }
  if (!input.soft || game.state !== 'play') return;
  if (isLocked()) {
    openQuiz('down');
    return;
  }
  if (settings.sdf > 40) {
    // ∞: сразу на дно, но без фиксации
    let moved = false;
    while (!collides(game.piece.m, game.piece.x, game.piece.y + 1)) {
      game.piece.y++;
      game.score++;
      moved = true;
    }
    if (moved) {
      game.fallTime = 0;
      drawGame();
    }
    return;
  }
  const step = fallInterval() / settings.sdf; // SDF: во сколько раз быстрее гравитации
  for (
    input.softTime += dt;
    input.softTime >= step && game.state === 'play' && input.soft;
    input.softTime -= step
  )
    performAction('down');
}
