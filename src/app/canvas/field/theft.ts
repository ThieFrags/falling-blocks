/** кража Бабиздюли: рука к Hold, фигура в лапах, закрытое окно */
import type { HeldPiece } from '../../../domain/types';
import { THEFT } from '../../../domain/config/modes/boss-phases';
import { plural } from '../../../domain/common/utils';
import { boss, game } from '../../../domain/state/state';
import { remakePiece } from '../../../domain/engine/pieces';
import { $, reducedMotion } from '../../common/dom';
import { DISPLAY_FONT } from '../../common/fonts';
import { drawBlock, hexOf, pieceCell } from './block';
import { fx } from './fx';

const FLY_MS = 480, // фигура летит от окна к боссу и обратно
  FUR = '#8f3f22',
  FUR_DARK = '#5f3a1e',
  SKIN = '#f0c08a',
  WARN = '#ff9f43';

const rowsOf = (held: HeldPiece) => {
  const piece = remakePiece(held);
  return { piece, rows: piece.m.filter(r => r.some(v => v)) };
};

// сколько прошло от кражи: 0…1, пока фигура летит к боссу
const stealing = () => {
  const { theft } = boss;
  return theft?.stage === 'away' ? Math.min(1, (THEFT.maxMs - theft.left) / FLY_MS) : 1;
};
const returning = () => (fx.returned ? (performance.now() - fx.returned.start) / FLY_MS : 1);

// нужен ли общий холст поверх страницы
export const isTheftShown = () =>
  !reducedMotion() && (boss.theft?.stage === 'warn' || stealing() < 1 || returning() < 1);

type Spot = { x: number; y: number };

export function drawTheft(c: CanvasRenderingContext2D, paw: Spot) {
  if (!isTheftShown()) return;
  const r = $('holdc').getBoundingClientRect(),
    window = { x: r.left + r.width / 2, y: r.top + r.height / 2 },
    at = (k: number): Spot => ({
      x: paw.x + (window.x - paw.x) * k,
      y: paw.y + (window.y - paw.y) * k - Math.sin(k * Math.PI) * 40,
    });
  const { theft } = boss,
    size = r.width / 7;
  if (theft?.stage === 'warn') {
    // тянется рывками: чем ближе кража, тем ближе рука
    const k = 1 - theft.left / THEFT.warningMs,
      reach = 0.15 + 0.75 * k + 0.05 * Math.sin(theft.left / 90);
    drawArm(c, at, reach);
  } else if (stealing() < 1) {
    const k = 1 - stealing();
    drawArm(c, at, k);
    drawFlying(c, theft!.piece!, at(k), size, k);
  }
  const back = returning();
  if (back < 1) drawFlying(c, fx.returned!.piece, at(back), size, back * 2);
}

// рука от босса: толстая линия из квадратов и ладонь с пальцами на конце
function drawArm(c: CanvasRenderingContext2D, at: (k: number) => Spot, reach: number) {
  const STEPS = 26;
  for (const [color, half] of [
    [FUR_DARK, 11],
    [FUR, 8],
  ] as const) {
    c.fillStyle = color;
    for (let i = 0; i <= STEPS; i++) {
      const { x, y } = at((reach * i) / STEPS);
      c.fillRect(x - half, y - half, half * 2, half * 2);
    }
  }
  const { x, y } = at(reach),
    grip = Math.sin(performance.now() / 110) * 3;
  c.fillStyle = FUR_DARK;
  c.fillRect(x - 17, y - 15, 32, 30);
  c.fillStyle = SKIN;
  c.fillRect(x - 14, y - 12, 26, 24);
  for (const dy of [-11, -3, 5]) c.fillRect(x - 27 - grip, y + dy, 14 + grip, 6);
}

// фигура крутится в полёте
function drawFlying(c: CanvasRenderingContext2D, held: HeldPiece, to: Spot, size: number, turn: number) {
  const { piece, rows } = rowsOf(held);
  c.save();
  c.translate(to.x, to.y);
  c.rotate((1 - turn) * 1.4);
  c.translate((-rows[0].length * size) / 2, (-rows.length * size) / 2);
  rows.forEach((r, j) => r.forEach((v, i) => v && drawBlock(c, i, j, pieceCell(piece, v), size)));
  c.restore();
}

// ---------- в лапах у босса, на его собственном холсте 56 на 50 ----------
const LOOT_CELL = 5;

export function drawLoot(canvas: HTMLCanvasElement) {
  const { theft } = boss;
  if (theft?.stage !== 'away' || (stealing() < 1 && !reducedMotion())) return;
  const c = canvas.getContext('2d')!,
    { piece, rows } = rowsOf(theft.piece!),
    left = Math.round((canvas.width - rows[0].length * LOOT_CELL) / 2),
    top = 45 - rows.length * LOOT_CELL,
    cells = rows.flatMap((r, j) => r.flatMap((v, i) => (v ? [[i, j, v]] : [])));
  c.fillStyle = '#1b1118';
  for (const [i, j] of cells)
    c.fillRect(left + i * LOOT_CELL - 1, top + j * LOOT_CELL - 1, LOOT_CELL + 2, LOOT_CELL + 2);
  for (const [i, j, v] of cells) {
    const x = left + i * LOOT_CELL,
      y = top + j * LOOT_CELL;
    c.fillStyle = hexOf(pieceCell(piece, v));
    c.fillRect(x, y, LOOT_CELL, LOOT_CELL);
    c.fillStyle = '#ffffff70';
    c.fillRect(x, y, LOOT_CELL, 1);
    c.fillStyle = '#00000050';
    c.fillRect(x, y + LOOT_CELL - 1, LOOT_CELL, 1);
  }
  // пальцы поверх добычи
  c.fillStyle = SKIN;
  const wide = rows[0].length * LOOT_CELL;
  for (const x of [left - 3, left + wide - 1]) for (const dy of [0, 3]) c.fillRect(x, 38 + dy, 4, 2);
}

// ---------- окно Hold, 80 на 64 ----------

// фигуру сейчас утащат: дрожит, рамка мигает, полоска показывает, сколько осталось
export function shakeHeld(c: CanvasRenderingContext2D, draw: () => void) {
  const { left } = boss.theft!;
  c.save();
  if (!reducedMotion()) c.translate(Math.sin(left / 35) * 1.6, 0);
  draw();
  c.restore();
  c.globalAlpha = Math.floor(left / 250) % 2 ? 1 : 0.5;
  c.strokeStyle = WARN;
  c.lineWidth = 2;
  c.strokeRect(1, 1, 78, 62);
  c.globalAlpha = 1;
  c.fillStyle = WARN;
  c.fillRect(4, 57, 72 * (left / THEFT.warningMs), 3);
}

// украдено: пустое место и ряды, которые осталось убрать
export function drawStolen(c: CanvasRenderingContext2D) {
  const { rows, left } = boss.theft!,
    need = THEFT.rowsToReturn - rows;
  c.strokeStyle = '#ffffff40';
  c.lineWidth = 2;
  c.setLineDash([5, 4]);
  c.strokeRect(2, 2, 76, 60);
  c.setLineDash([]);
  for (let i = 0; i < THEFT.rowsToReturn; i++) {
    c.fillStyle = i < rows ? '#6ee7a0' : '#ffffff30';
    for (let x = 0; x < 6; x++) c.fillRect(17 + x * 8, 11 + i * 11, 7, 8);
  }
  c.fillStyle = '#fff6d8';
  c.font = `8px ${DISPLAY_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('ещё ' + plural(need, 'ряд', 'ряда', 'рядов'), 40, 44);
  c.fillStyle = WARN;
  c.fillRect(6, 55, 68 * (left / THEFT.maxMs), 3); // само вернётся, когда полоска кончится
}

// пока фигура летит обратно, в окне её ещё нет
export const isHeldFlying = () => !!game.held && !reducedMotion() && returning() < 1;
