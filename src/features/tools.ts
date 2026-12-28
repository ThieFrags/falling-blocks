/** ресурсы и предметы крафтера */
import type { Piece, Point, Resource, ToolKey } from '../types';
import { toolKeys, toolCost } from './perks';
import { tools, run, game, input, quiz } from '../core/state';
import { renderInventory } from '../ui/hotbar';
import { shuffle } from '../core/random';
import { clamp } from '../core/utils';
import { isFrozen } from '../fx/shows';
import { showBonus, showAimHint, hideAimHint } from '../ui/messages';
import { isRhythm, onBeat } from './rhythm';
import { useCart, useMagnet, useRewind } from './blueprints';
import { drawGame } from '../render/board';
import { isLocked, openQuiz } from './quiz';
import { collides, createPiece, unstick } from '../engine/pieces';
import { tsunamiShow } from '../fx/show-tsunami';
import { cellsFx } from '../fx/particles';
import { resolve } from '../engine/board';
import { pickaxeShow } from '../fx/show-pickaxe';

const costOf = (k: ToolKey) => Object.entries(toolCost(k)) as [Resource, number][];
export const canAfford = (k: ToolKey) =>
  toolKeys().includes(k) && costOf(k).every(([r, n]) => tools.stock[r] >= n);

export const payFor = (k: ToolKey) => {
  for (const [r, n] of costOf(k)) tools.stock[r] -= n;
  run.crafted++;
  renderInventory();
};

export function gainResources(n: number) {
  while (n--) {
    if (!tools.bag.length) tools.bag = shuffle(['S', 'S', 'I', 'I', 'Y', 'Y']);
    tools.stock[tools.bag.pop()!]++;
  }
  renderInventory();
}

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
    showBonus('Не хватает ресурсов');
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
  drawGame();
}

export const tntPiece = (x: number, y: number): Piece => ({
  m: [[1]],
  t: -1,
  s: 0,
  c: '#ff4d4d',
  mark: -1,
  el: null,
  tnt: true,
  x,
  y,
});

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
  showBonus('Динамит! Наведи и брось');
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
    showBonus('Пустот нет');
    return;
  }
  payFor('bucket');
  tsunamiShow(() => {
    const poured = findHoles()
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    poured.forEach(([x, y]) => (game.grid[y][x] = 'water'));
    cellsFx(poured);
    showBonus('Вода залила пустот: ' + poured.length);
    resolve();
    unstick();
    drawGame();
  });
}

// кирка: игра ждёт, пока игрок выберет блок; прицел сразу на ближайшем
export function startAim() {
  if (!game.grid.some(r => r.some(c => c))) {
    showBonus('Ломать пока нечего');
    return;
  }
  const from = clamp(game.piece.x + 1, 0, 9);
  const x = [...Array(10).keys()]
    .sort((a, b) => Math.abs(a - from) - Math.abs(b - from))
    .find(c => game.grid.some(r => r[c]))!; // хотя бы один блок есть, проверили выше
  tools.aim = { x, y: game.grid.findIndex(r => r[x]) };
  game.state = 'aim';
  showAimHint();
}

export function moveAim(dx: number, dy: number) {
  if (!tools.aim) return;
  tools.aim.x = clamp(tools.aim.x + dx, 0, 9);
  tools.aim.y = clamp(tools.aim.y + dy, 0, 19);
  drawGame();
}

export function cancelAim() {
  tools.aim = null;
  hideAimHint();
  game.state = 'play';
  drawGame();
}

export function confirmAim() {
  if (!tools.aim) return;
  const { x, y } = tools.aim;
  if (!game.grid[y][x]) {
    showBonus('Тут пусто');
    return;
  }
  payFor('pick');
  game.fallTime = 0;
  cancelAim();
  pickaxeShow(x, y, () => {
    if (!game.grid[y][x]) return; // блок успел исчезнуть сам
    cellsFx([[x, y]]);
    game.grid[y][x] = null;
    drawGame();
  });
}
