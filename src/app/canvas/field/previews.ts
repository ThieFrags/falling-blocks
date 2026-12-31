/** окошки Hold и Дальше */
import type { Piece } from '../../../domain/types';
import { SHORT_CIRCUIT } from '../../../domain/config/modes/boss-phases';
import { PIECE_SWAP } from '../../../domain/config/modes/boss-tricks';
import { boss, game } from '../../../domain/state/state';
import { hasCurse, isHoldStolen, isShorted } from '../../../domain/rules/boss';
import { floorCurse } from '../../../domain/rules/perks';
import { remakePiece } from '../../../domain/engine/pieces';
import { $ } from '../../common/dom';
import { drawBlock, pieceCell } from './block';
import { drawBox, drawHoldFlash } from './surprise-box';
import { drawStolen, isHeldFlying, shakeHeld } from './theft';
import { SPRITE_SIZE, spinFrames } from '../items/voxels';
import type { Brush } from '../pixi/brush';
import { paintCanvas } from '../pixi/page-canvas';

const SWAP_COLOR = '#ff5fa8'; // розовый, как у Гада

// окошки «Hold» и «Дальше»: логический размер 80 на 64 и 80 на 240, холст втрое плотнее
const paintPreview = (id: string, draw: (c: Brush) => void) =>
  paintCanvas($<HTMLCanvasElement>(id), c => {
    c.scale(3, 3);
    draw(c);
  });

// фигура по центру полосы высотой rows клеток, начиная с клетки top
export function drawPreview(c: Brush, piece: Piece, top: number, rows: number) {
  if (piece.isBoxed) {
    drawBox(c, 8, top * 16 + 8, 1.6);
    return;
  }
  // гигантская в окошко целиком не влезает, рисуем мельче
  const size = piece.prank === 'giant' ? 10 : 16,
    k = 16 / size,
    shown = piece.m.filter(r => r.some(v => v)),
    ox = (5 * k - shown[0].length) / 2,
    oy = top * k + (rows * k - shown.length) / 2;
  shown.forEach((r, j) => r.forEach((v, i) => v && drawBlock(c, ox + i, oy + j, pieceCell(piece, v), size)));
}

export const drawHold = () => paintPreview('holdc', drawHeld);

function drawHeld(c: Brush) {
  if (hasCurse('lock') || floorCurse('hold')) {
    c.imageSmoothingEnabled = false;
    c.drawImage(spinFrames('lock')[0], 18, 10, SPRITE_SIZE, SPRITE_SIZE);
    return;
  }
  if (isHoldStolen()) {
    drawStolen(c);
    return;
  }
  const { held } = game;
  if (!held || isHeldFlying()) return;
  const drawPiece = () => {
    c.globalAlpha = game.canHold ? 1 : 0.35; // тусклая, пока обмен недоступен
    drawPreview(c, remakePiece(held), 0, 4);
  };
  if (boss.theft) shakeHeld(c, drawPiece);
  else drawPiece();
  drawHoldFlash(c);
  c.globalAlpha = 1;
  if (isShorted('hold')) drawShort(c, boss.shorted.hold! / SHORT_CIRCUIT.offMs);
}

// Вольт отключил Hold: искрит, полоска показывает, сколько ждать
function drawShort(c: Brush, left: number) {
  c.fillStyle = '#0a1230b0';
  c.fillRect(0, 0, 80, 64);
  c.fillStyle = Math.floor(performance.now() / 120) % 5 ? '#ffe14d' : '#ffffff';
  for (const [x, y, w] of [
    [42, 12, 10],
    [38, 18, 10],
    [34, 24, 18],
    [40, 30, 10],
    [36, 36, 10],
    [33, 42, 7],
  ])
    c.fillRect(x, y, w, 6);
  c.fillStyle = '#5ce1ff';
  c.fillRect(6, 56, 68 * left, 4);
}

// пчёлы закрывают очередь
export function drawBees(c: Brush) {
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
function drawSwapped(c: Brush, piece: Piece, place: number) {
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

export const drawQueue = () => paintPreview('next', drawNext);

function drawNext(c: Brush) {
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
