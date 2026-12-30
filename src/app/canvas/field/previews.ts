/** окошки Hold и Дальше */
import type { Piece } from '../../../domain/types';
import { PIECE_SWAP } from '../../../domain/config/modes/boss-specials';
import { boss, game } from '../../../domain/state/state';
import { hasCurse } from '../../../domain/rules/boss';
import { floorCurse } from '../../../domain/rules/perks';
import { createPiece } from '../../../domain/engine/pieces';
import { $ } from '../../common/dom';
import { drawBlock } from './block';
import { SPRITE_SIZE, spinFrames } from '../items/voxels';

const SWAP_COLOR = '#ff5fa8'; // розовый, как у Гада

// окошки «Hold» и «Дальше»: логический размер 80 на 64 и 80 на 240, холст втрое плотнее
export function previewContext(id: string) {
  const c = $<HTMLCanvasElement>(id).getContext('2d')!;
  c.setTransform(3, 0, 0, 3, 0, 0);
  c.clearRect(0, 0, 80, 240);
  return c;
}

// фигура по центру полосы высотой rows клеток, начиная с клетки top
export function drawPreview(c: CanvasRenderingContext2D, piece: Piece, top: number, rows: number) {
  // гигантская в окошко целиком не влезает, рисуем мельче
  const size = piece.prank === 'giant' ? 10 : 16,
    k = 16 / size,
    shown = piece.m.filter(r => r.some(v => v)),
    ox = (5 * k - shown[0].length) / 2,
    oy = top * k + (rows * k - shown.length) / 2;
  shown.forEach((r, j) =>
    r.forEach((v, i) => v && drawBlock(c, ox + i, oy + j, v === 2 ? 'rb' : piece.c, size)),
  );
}

export function drawHold() {
  const c = previewContext('holdc');
  if (hasCurse('lock') || floorCurse('hold')) {
    c.imageSmoothingEnabled = false;
    c.drawImage(spinFrames('lock')[0], 18, 10, SPRITE_SIZE, SPRITE_SIZE);
    return;
  }
  if (!game.held) return;
  c.globalAlpha = game.canHold ? 1 : 0.35; // тусклая, пока обмен недоступен
  drawPreview(c, createPiece(game.held.t, game.held.mark, game.held.el), 0, 4);
  c.globalAlpha = 1;
}

// пчёлы закрывают очередь
export function drawBees(c: CanvasRenderingContext2D) {
  const t = performance.now() / 1000;
  c.fillStyle = '#d98f1e';
  c.fillRect(0, 0, 80, 240);
  for (let i = 0; i < 16; i++) {
    const x = 40 + 34 * Math.sin(t * (1 + (i % 4) * 0.4) + i * 2.1),
      y = 120 + 112 * Math.sin(t * (0.7 + (i % 3) * 0.3) + i * 1.3);
    c.fillStyle = '#ffffffb0';
    c.fillRect(x - 1, y - 6 + (Math.floor(t * 20 + i) % 2) * 2, 6, 4);
    for (const [dx, color] of [
      [-5, '#ffd23f'],
      [-2, '#1b1b22'],
      [1, '#ffd23f'],
      [4, '#1b1b22'],
    ] as const) {
      c.fillStyle = color;
      c.fillRect(x + dx, y - 3, 3, 7);
    }
  }
}

// Гад метит фигуру: рамка мигает, полоска показывает, сколько осталось; после подмены вспышка гаснет
function drawSwapped(c: CanvasRenderingContext2D, piece: Piece, place: number) {
  const { left, isDone } = boss.swap!,
    top = place * 48;
  c.globalAlpha = 1;
  c.save();
  if (!isDone) c.translate(Math.sin(left / 40) * 1.5, 0);
  drawPreview(c, piece, place * 3, 3);
  c.restore();
  c.fillStyle = c.strokeStyle = SWAP_COLOR;
  if (isDone) {
    c.globalAlpha = Math.max(0, left / PIECE_SWAP.flashMs) * 0.8;
    c.fillRect(1, top + 1, 78, 46);
    return;
  }
  c.lineWidth = 2;
  c.globalAlpha = Math.floor(left / 250) % 2 ? 1 : 0.55;
  c.strokeRect(2, top + 2, 76, 44);
  c.globalAlpha = 1;
  c.fillRect(4, top + 41, 72 * Math.max(0, left / PIECE_SWAP.warningMs), 3);
}

export function drawQueue() {
  const c = previewContext('next');
  if (hasCurse('hive')) {
    drawBees(c);
    return;
  }
  game.queue.slice(0, floorCurse('blind') ? 1 : 5).forEach((piece, n) => {
    if (boss.swap?.piece === piece) {
      drawSwapped(c, piece, n);
      return;
    }
    c.globalAlpha = n ? 0.7 : 1; // ближайшая фигура ярче остальных
    drawPreview(c, piece, n * 3, 3);
  });
  c.globalAlpha = 1;
}
