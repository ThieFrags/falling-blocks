/** предметы крафтера */
import type { Point, ToolKey } from '../types';
import { clamp } from '../common/utils';
import { emit } from '../events/events';
import { stage } from '../ports/ports';
import { game, input, quiz, tools } from '../state/state';
import { isFrozen } from '../rules/frozen';
import { toolKeys } from '../rules/perks';
import { isLocked } from '../rules/quiz';
import { isRhythm } from '../rules/rhythm';
import { unstick } from '../engine/movement';
import { collides, createPiece, tntPiece } from '../engine/pieces';
import { resolve } from '../engine/resolve';
import { useCart, useMagnet, useRewind } from './blueprints';
import { openQuiz } from './quiz';
import { onBeat } from './rhythm';
import { canAfford, payFor } from './stock';

// answered: действие пришло после верного ответа, ритм и замок повторно не проверяем
// at: когда нажали клавишу, для оценки в ритме
export function useTool(k: ToolKey, answered?: boolean, at?: number) {
  if (game.state === 'aim') {
    if (k === 'pick') cancelAim();
    return;
  }
  if (game.state !== 'play' || game.piece.tnt || (isFrozen() && !answered)) return;
  if (!toolKeys().includes(k)) return;
  if (!canAfford(k)) {
    emit('bonus', 'Не хватает ресурсов');
    return;
  }
  if (isRhythm() && !answered && !onBeat(at)) return;
  input.dirs = [];
  input.soft = false;
  if (k === 'tnt') useDynamite();
  else if (k === 'pick') startAim();
  else if (k === 'bucket') useBucket();
  else if (k === 'cart') useCart();
  else if (k === 'magnet') useMagnet();
  else useRewind();
}

export function useDynamite() {
  // динамит подменяет фигуру: на замке тоже через вопрос
  if (isLocked()) {
    openQuiz('tnt');
    return;
  }
  const at = [
    [clamp(game.piece.x + 1, 0, 9), Math.max(0, game.piece.y)],
    [4, 0],
  ].find(([x, y]) => !collides([[1]], x, y));
  if (!at) return;
  payFor('tnt');
  game.queue.unshift(createPiece(game.piece.t, game.piece.mark, game.piece.el)); // текущая фигура вернётся следующей
  game.piece = tntPiece(at[0], at[1]);
  quiz.locked = false;
  game.fallTime = 0;
  emit('bonus', 'Динамит! Наведи и брось');
}

// пустоты под блоками, не занятые текущей фигурой
export function findHoles() {
  const holes: Point[] = [];
  for (let x = 0; x < 10; x++) {
    let covered = false;
    for (let y = 0; y < 20; y++) {
      if (game.grid[y][x]) covered = true;
      else if (covered && !game.piece.m[y - game.piece.y]?.[x - game.piece.x]) holes.push([x, y]);
    }
  }
  return holes;
}

// вода заполняет до 5 самых глубоких пустот. Пока волна идёт, игра продолжается,
// поэтому пустоты ищем в тот момент, когда она накрыла поле
export function useBucket() {
  if (!findHoles().length) {
    emit('bonus', 'Пустот нет');
    return;
  }
  payFor('bucket');
  stage.play({ kind: 'tsunami' }, () => {
    const poured = findHoles()
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    poured.forEach(([x, y]) => (game.grid[y][x] = 'water'));
    emit('sparks', poured);
    emit('bonus', 'Вода залила пустот: ' + poured.length);
    resolve();
    unstick();
  });
}

// кирка: игра ждёт, пока игрок выберет блок; прицел сразу на ближайшем
export function startAim() {
  if (!game.grid.some(r => r.some(c => c))) {
    emit('bonus', 'Ломать пока нечего');
    return;
  }
  const from = clamp(game.piece.x + 1, 0, 9);
  const x = [...Array(10).keys()]
    .sort((a, b) => Math.abs(a - from) - Math.abs(b - from))
    .find(c => game.grid.some(r => r[c]))!; // хотя бы один блок есть, проверили выше
  tools.aim = { x, y: game.grid.findIndex(r => r[x]) };
  game.state = 'aim';
  emit('aimStarted');
}

export function moveAim(dx: number, dy: number) {
  if (!tools.aim) return;
  tools.aim.x = clamp(tools.aim.x + dx, 0, 9);
  tools.aim.y = clamp(tools.aim.y + dy, 0, 19);
}

export function cancelAim() {
  tools.aim = null;
  emit('aimEnded');
  game.state = 'play';
}

export function confirmAim() {
  if (!tools.aim) return;
  const { x, y } = tools.aim;
  if (!game.grid[y][x]) {
    emit('bonus', 'Тут пусто');
    return;
  }
  payFor('pick');
  game.fallTime = 0;
  cancelAim();
  stage.play({ kind: 'pickaxe', x, y }, () => {
    if (!game.grid[y][x]) return; // блок успел исчезнуть сам
    emit('sparks', [[x, y]]);
    game.grid[y][x] = null;
  });
}
