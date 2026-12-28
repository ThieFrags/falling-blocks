/** игровое поле */
import type { Piece, Point } from '../types';
import { game, run, boss, tools, landing } from '../core/state';
import { $ } from '../core/utils';
import { isBossFight } from '../features/boss';
import { drawThreats, drawCurses } from './throws';
import { drawCat } from './cat';
import { drawParticles, hexOf } from '../fx/particles';
import { drawHold, drawQueue } from './previews';
import { renderHud } from '../ui/hud';
import { drawBlock } from './block';
import { clusters } from '../engine/board';
import { clusterSize, hasRelic } from '../features/perks';
import { collides } from '../engine/pieces';
import { lockDelay } from '../engine/landing';

export const CELL = 30; // логический размер клетки поля, сам холст вдвое плотнее

export function drawGame() {
  if (!game.piece) return;
  const c = $<HTMLCanvasElement>('board').getContext('2d')!;
  c.setTransform(2, 0, 0, 2, 0, 0);
  drawField(c);
  if (isBossFight()) drawThreats(c);
  if (run.active) drawCat(c);
  if (game.state !== 'over' && !boss.dying) drawActivePiece(c);
  if (tools.aim) drawAim(c);
  if (isBossFight()) drawCurses(c);
  drawParticles(c);
  drawHold();
  drawQueue();
  renderHud();
}

export function drawField(c: CanvasRenderingContext2D) {
  c.clearRect(0, 0, 300, 600);
  c.fillStyle = '#ffffff08';
  for (let x = 0; x < 10; x += 2) c.fillRect(x * CELL, 0, CELL, 600);
  c.fillStyle = '#ffffff0b';
  for (let y = 1; y < 20; y++) c.fillRect(0, y * CELL - 0.5, 300, 1);
  game.grid.forEach((r, y) => r.forEach((color, x) => color && drawBlock(c, x, y, color, CELL)));
  // подсветка: в группе уже 8+ клеток, скоро взорвётся
  c.strokeStyle = '#ffffffc0';
  c.lineWidth = 2;
  for (const [x, y] of clusters()
    .filter(g => g.length >= clusterSize() - 4)
    .flat())
    c.strokeRect(x * CELL + 5, y * CELL + 5, 20, 20);
}

// пьяная качается, желе дрожит; на столкновения это не влияет
export function wobble(p: Piece, i: number, j: number): Point {
  const t = performance.now() / 1000;
  if (p.prank === 'drunk') return [Math.sin(t * 5 + j * 0.7) * 0.22, Math.cos(t * 3.5 + i * 0.6) * 0.1];
  if (p.prank === 'jelly') return [Math.sin(t * 11 + j * 1.6) * 0.09, Math.sin(t * 9 + i * 1.9) * 0.11];
  return [0, 0];
}

// фигура и её тень там, где она приземлится
export function drawActivePiece(c: CanvasRenderingContext2D) {
  const p = game.piece;
  let floor = p.y;
  while (!collides(p.m, p.x, floor + 1)) floor++;
  p.m.forEach((r, j) =>
    r.forEach((v, i) => {
      if (!v) return;
      const x = (p.x + i) * CELL,
        y = (floor + j) * CELL;
      c.fillStyle = hexOf(p.c) + '26';
      c.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
      c.strokeStyle = hexOf(p.c);
      c.lineWidth = 2;
      c.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
      const [dx, dy] = wobble(p, i, j);
      drawBlock(c, p.x + i + dx, p.y + j + dy, v === 2 ? 'rb' : p.tnt ? 'tnt' : p.c, CELL);
      // стоит на опоре: белеет, пока время выходит
      if (landing.piece !== p || !landing.time || game.state !== 'play') return;
      c.fillStyle = `rgba(255,255,255,${0.45 * Math.min(1, landing.time / lockDelay())})`;
      c.fillRect(x + dx * CELL + 1, (p.y + j + dy) * CELL + 1, CELL - 2, CELL - 2);
    }),
  );
  if (!p.tnt) return;
  // что заденет динамит
  c.strokeStyle = '#ff4d4d';
  c.setLineDash([6, 4]);
  const reach = hasRelic('shrapnel') ? 2 : 1;
  c.strokeRect(
    (p.x - reach) * CELL,
    (floor + 1 - reach) * CELL,
    CELL * (2 * reach + 1),
    CELL * (2 * reach + 1),
  );
  c.setLineDash([]);
}

export function drawAim(c: CanvasRenderingContext2D) {
  c.strokeStyle = '#fff';
  c.lineWidth = 4;
  c.strokeRect(tools.aim!.x * CELL + 2, tools.aim!.y * CELL + 2, CELL - 4, CELL - 4);
}
