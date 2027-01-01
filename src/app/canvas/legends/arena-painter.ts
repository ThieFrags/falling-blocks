/** поле арены: сетка, блоки, фигура и её тень */
import type { Point } from '../../../domain/types';
import type { AnyBattle } from '../../../domain/arena/battle';
import type { ArenaField } from '../../../domain/arena/field';
import { type Flyer, RAINBOW_CELL, RAINBOW_LOOK, flyerCells, landingOf } from '../../../domain/arena/flight';
import { drawBlock } from '../field/block';
import type { Brush } from '../pixi/brush';

type Canvas = Brush;

// Насколько сдвинуть, сжать и повернуть блок в этом кадре: притяжение, тряска, всасывание.
// Сдвиг в клетках, поворот в радианах; null рисует блок на своём месте, alpha 0 прячет
export interface BlockPose {
  dx?: number;
  dy?: number;
  scaleX?: number;
  scaleY?: number;
  turn?: number;
  alpha?: number;
}
export type PoseOf = (x: number, y: number) => BlockPose | null;

// блок в любом месте поля, в том числе между клетками
export function drawPosedBlock(c: Canvas, x: number, y: number, look: string, cell: number, pose: BlockPose) {
  const { dx = 0, dy = 0, scaleX = 1, scaleY = 1, turn = 0, alpha = 1 } = pose;
  if (alpha <= 0) return;
  c.save();
  c.globalAlpha *= alpha;
  c.translate((x + dx + 0.5) * cell, (y + dy + 0.5) * cell);
  c.rotate(turn);
  c.scale(scaleX, scaleY);
  c.translate(-cell / 2, -cell / 2);
  drawBlock(c, 0, 0, look, cell);
  c.restore();
}

export function drawWell(c: Canvas, { width, height }: ArenaField, cell: number, color = '#0a0d1a') {
  c.fillStyle = color;
  c.fillRect(0, 0, width * cell, height * cell);
  c.fillStyle = '#ffffff08';
  for (let x = 0; x < width; x += 2) c.fillRect(x * cell, 0, cell, height * cell);
  c.fillStyle = '#ffffff0b';
  for (let y = 1; y < height; y++) c.fillRect(0, y * cell - 0.5, width * cell, 1);
}

export function drawBlocks(c: Canvas, field: ArenaField, cell: number, poseOf?: PoseOf) {
  field.blocks.forEach((row, y) =>
    row.forEach((block, x) => {
      if (!block) return;
      const pose = poseOf?.(x, y);
      if (pose) drawPosedBlock(c, x, y, block.look, cell, pose);
      else drawBlock(c, x, y, block.look, cell);
    }),
  );
}

// цвет радужная клетка получит, когда ляжет
export const cellLook = (look: string, isRainbow: boolean) => (isRainbow ? RAINBOW_LOOK : look);

export function drawFlyer(c: Canvas, flyer: Flyer, cell: number, poseOf?: PoseOf) {
  for (const [x, y] of flyerCells(flyer)) {
    const look = flyer.isTnt
      ? 'tnt'
      : cellLook(flyer.look, flyer.m[y - flyer.y][x - flyer.x] === RAINBOW_CELL);
    drawPosedBlock(c, x, y, look, cell, poseOf?.(x, y) ?? {});
  }
}

// контур клеток: место посадки, прицел, разметка
export function outlineCells(
  c: Canvas,
  cells: Point[],
  cell: number,
  color: string,
  { dash = [], width = 2 }: { dash?: number[]; width?: number } = {},
) {
  const taken = new Set(cells.map(([x, y]) => `${x},${y}`));
  c.save();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.setLineDash(dash);
  c.beginPath();
  for (const [x, y] of cells) {
    const [left, top] = [x * cell, y * cell];
    for (const [dx, dy, x0, y0, x1, y1] of [
      [0, -1, 0, 0, cell, 0],
      [1, 0, cell, 0, cell, cell],
      [0, 1, cell, cell, 0, cell],
      [-1, 0, 0, cell, 0, 0],
    ]) {
      if (taken.has(`${x + dx},${y + dy}`)) continue;
      c.moveTo(left + x0, top + y0);
      c.lineTo(left + x1, top + y1);
    }
  }
  c.stroke();
  c.restore();
}

// место посадки активной фигуры
export function drawLanding(c: Canvas, { field, flyer }: AnyBattle, cell: number) {
  if (!flyer) return;
  const cells = flyerCells(landingOf(field, flyer));
  c.fillStyle = flyer.look + '2e';
  for (const [x, y] of cells) c.fillRect(x * cell, y * cell, cell, cell);
  outlineCells(c, cells, cell, flyer.look);
}
