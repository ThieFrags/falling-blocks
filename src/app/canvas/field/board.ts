/** игровое поле */
import type { Piece, Point } from '../../../domain/types';
import { COLOR_BLAST } from '../../../domain/config/shared/color-blasts';
import { LAST_COLUMN, LAST_ROW } from '../../../domain/config/shared/board-size';
import { PICKAXE_REACH_CELLS } from '../../../domain/config/shared/tool-effects';
import { boss, game, landing, tools } from '../../../domain/state/state';
import { isBossFight } from '../../../domain/rules/boss';
import { clusterSize, dynamiteReach, hasCat } from '../../../domain/rules/perks';
import { clusters } from '../../../domain/engine/board';
import { lockDelay } from '../../../domain/engine/landing';
import { collides } from '../../../domain/engine/pieces';
import { $ } from '../../common/dom';
import { drawBlock, hexOf, pieceCell } from './block';
import { drawBossPhase } from './boss-phase';
import { CELL } from './canvas';
import { drawCat } from './cat';
import { drawParticles } from './particles';
import { drawHold, drawQueue } from './previews';
import { drawClosedPiece } from './surprise-box';
import { drawCurses, drawThreats } from './throws';
import type { Brush, PageBrush } from '../pixi/brush';
import { drawBlasts, drawFuryHalo, fieldWave } from './blasts';
import { graphics, paintCanvas } from '../pixi/page-canvas';

export function drawGame() {
  if (!game.piece) return;
  paintCanvas($<HTMLCanvasElement>('board'), drawBoard);
  drawHold();
  drawQueue();
}

function drawBoard(c: PageBrush) {
  c.scale(2, 2);
  drawField(c);
  if (isBossFight()) {
    drawBossPhase(c);
    drawThreats(c);
  }
  if (hasCat()) drawCat(c);
  drawBlasts(c);
  // волна сдвигает нарисованное до неё: фигура, которой управляет игрок, стоит ровно
  const wave = fieldWave();
  if (wave)
    c.bend?.((x, y) => {
      const [dx, dy] = wave(x / 2, y / 2);
      return [dx * 2, dy * 2];
    });
  if (game.state !== 'over' && !boss.dying) {
    if (graphics.isOnGpu) drawFuryHalo(c);
    drawActivePiece(c);
  }
  if (tools.aim) drawAim(c);
  if (isBossFight()) drawCurses(c);
  drawParticles(c);
}

export function drawField(c: Brush) {
  c.fillStyle = '#ffffff08';
  for (let x = 0; x < 10; x += 2) c.fillRect(x * CELL, 0, CELL, 600);
  c.fillStyle = '#ffffff0b';
  for (let y = 1; y < 20; y++) c.fillRect(0, y * CELL - 0.5, 300, 1);
  game.grid.forEach((r, y) => r.forEach((color, x) => color && drawBlock(c, x, y, color, CELL)));
  // подсветка: группе не хватает до взрыва нескольких клеток
  c.strokeStyle = '#ffffffc0';
  c.lineWidth = 2;
  for (const [x, y] of clusters()
    .filter(g => g.length >= clusterSize() - COLOR_BLAST.highlightBefore)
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
export function drawActivePiece(c: Brush) {
  const p = game.piece;
  if (p.isBoxed) {
    drawClosedPiece(c, p);
    return;
  }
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
      drawBlock(c, p.x + i + dx, p.y + j + dy, pieceCell(p, v), CELL);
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
  const reach = dynamiteReach();
  c.strokeRect(
    (p.x - reach) * CELL,
    (floor + 1 - reach) * CELL,
    CELL * (2 * reach + 1),
    CELL * (2 * reach + 1),
  );
  c.setLineDash([]);
}

export function drawAim(c: Brush) {
  const { x, y } = tools.aim!;
  const left = Math.max(0, x - PICKAXE_REACH_CELLS);
  const top = Math.max(0, y - PICKAXE_REACH_CELLS);
  const width = Math.min(LAST_COLUMN, x + PICKAXE_REACH_CELLS) - left + 1;
  const height = Math.min(LAST_ROW, y + PICKAXE_REACH_CELLS) - top + 1;
  c.fillStyle = '#ffffff22';
  c.fillRect(left * CELL, top * CELL, width * CELL, height * CELL);
  c.strokeStyle = '#fff';
  c.lineWidth = 4;
  c.strokeRect(left * CELL + 2, top * CELL + 2, width * CELL - 4, height * CELL - 4);
}
