/** Хранитель времени: что его приёмы рисуют на поле: контур копии, призрак, падение и полёт силуэтов */
import type { Matrix, Point } from '../../../../domain/types';
import { type Flyer, flyerCells } from '../../../../domain/arena/flight';
import { type MoveRecord, moveMs, poseAt } from '../../../../domain/arena/mechanics/move-record';
import type { CopyAim } from '../../../../domain/arena/mechanics/copy-drop';
import { matrixCells } from '../../../../domain/arena/legend';
import type { CopyForecast } from '../../../../domain/mechanics/legends/keeper/keeper-copy';
import { reducedMotion } from '../../../common/dom';
import { TEXT_FONT } from '../../../common/fonts';
import { drawBlock } from '../../field/block';
import { drawPosedBlock, outlineCells } from '../arena-painter';
import { easeIn, easeInOut, easeOut, mix, portion } from '../motion';
import { drawRoman } from './keeper-dial';
import { CELL, DANGER, FIELD, GHOST, GLOW, WINDOW, fieldPoint, miniCells } from './keeper-layout';
import { drawSpirit } from './keeper-owl';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

export const REPLAY_PAUSE_MS = 700; // призрак показал ход и замер, прежде чем показать снова

const COLUMNS = WINDOW.columns;
const SPIRIT_CELLS = 2.5;

const middle = (cells: Point[]): Point => [
  cells.reduce((sum, [x]) => sum + x, 0) / cells.length + 0.5,
  cells.reduce((sum, [, y]) => sum + y, 0) / cells.length + 0.5,
];

// Место копии: бегущий пунктир, номер деления внутри и столбец, по которому она придёт
// Следующая копия: только набросок, ход игрока её ещё подвинет
export function drawNextContour(c: Canvas, copy: Flyer, sector: number) {
  const cells = flyerCells(copy).filter(([, y]) => y >= 0);
  if (!cells.length) return;
  c.save();
  c.globalAlpha *= 0.6;
  outlineCells(c, cells, CELL, GLOW, { width: 2, dash: [2, 5] });
  const [x, y] = middle(cells).map(v => v * CELL);
  drawRoman(c, sector, x, y, GLOW, 10);
  c.restore();
}

export function drawContour(c: Canvas, plan: CopyForecast, sector: number, time: number, alpha: number) {
  const cells = flyerCells(plan.copy).filter(([, y]) => y >= 0),
    isBad = plan.isCramped || plan.isDeadly,
    color = isBad ? DANGER : GHOST;
  if (!cells.length || alpha <= 0) return;
  c.save();
  c.globalAlpha *= alpha;
  const left = Math.min(...cells.map(([x]) => x)),
    right = Math.max(...cells.map(([x]) => x)) + 1,
    top = Math.min(...cells.map(([, y]) => y));
  const beam = c.createLinearGradient(0, 0, 0, Math.max(1, top * CELL));
  beam.addColorStop(0, color + '30');
  beam.addColorStop(1, color + '08');
  c.fillStyle = beam;
  c.fillRect(left * CELL, 0, (right - left) * CELL, top * CELL);
  c.fillStyle = color + '3a';
  for (const [x, y] of cells) c.fillRect(x * CELL, y * CELL, CELL, CELL);
  // тёмная подложка: пунктир виден и поверх блоков, которые уйдут вместе с рядом
  outlineCells(c, cells, CELL, '#0a0d1ae0', { width: 5 });
  c.lineDashOffset = reducedMotion() ? 0 : -time / 60;
  outlineCells(c, cells, CELL, color, { width: 3, dash: [8, 6] });
  const [x, y] = middle(cells).map(v => v * CELL);
  c.fillStyle = '#0a0d1ac0';
  c.beginPath();
  c.arc(x, y, 12, 0, Math.PI * 2);
  c.fill();
  drawRoman(c, sector, x, y, color, 10);
  c.restore();
}

// чем опасна копия: поверх всего, иначе слова закрыла бы летящая фигура
export function drawWarning(c: Canvas, plan: CopyForecast) {
  if (!plan.isCramped && !plan.isDeadly) return;
  const cells = flyerCells(plan.copy),
    text = plan.isCramped ? 'не влезет' : 'перекроет вход!',
    x = middle(cells)[0] * CELL,
    y = Math.max(...cells.map(cell => cell[1])) * CELL + CELL + 16;
  c.save();
  c.font = `700 15px ${TEXT_FONT}`;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  const width = c.measureText(text).width,
    left = Math.min(Math.max(4, x - width / 2), COLUMNS * CELL - width - 4);
  c.fillStyle = '#120c16e0';
  c.fillRect(left - 4, y - 11, width + 8, 22);
  c.fillStyle = '#ffd0d5';
  c.fillText(text, left, y);
  c.restore();
}

// Какие ряды уйдут: белым после хода игрока, мятным после копии
export function drawRowPlans(c: Canvas, plan: CopyForecast, width: number) {
  for (const [rows, color] of [
    [plan.playerRows, '#ffffff'],
    [plan.copyRows, GHOST],
  ] as const)
    for (const y of rows) {
      c.fillStyle = color + '1c';
      c.fillRect(0, y * CELL, width * CELL, CELL);
      c.fillStyle = color;
      const isCopy = color === GHOST;
      // метки по разным краям: оба цвета видны и на одном ряду
      const x = isCopy ? width * CELL : 0,
        inward = isCopy ? -9 : 9;
      c.beginPath();
      c.moveTo(x, y * CELL + 7);
      c.lineTo(x + inward, (y + 0.5) * CELL);
      c.lineTo(x, (y + 1) * CELL - 7);
      c.fill();
    }
}

// метка на балке над столбцами: сюда упадёт эта копия, бледная метка у следующей
export function drawRailMark(c: Canvas, record: MoveRecord, sector: number, isNext: boolean, time: number) {
  const xs = matrixCells(record.m).map(([i]) => record.x + i),
    left = FIELD.x + Math.min(...xs) * CELL,
    right = FIELD.x + (Math.max(...xs) + 1) * CELL,
    x = (left + right) / 2,
    bob = isNext ? 0 : Math.sin(time / 260) * 1.5;
  c.save();
  c.globalAlpha *= isNext ? 0.5 : 1;
  c.fillStyle = isNext ? GLOW : GHOST;
  c.fillRect(left + 1, FIELD.y - 5, right - left - 2, 4);
  c.beginPath();
  c.arc(x, FIELD.y - 15 + bob, 10, 0, Math.PI * 2);
  c.fill();
  drawRoman(c, sector, x, FIELD.y - 15 + bob, '#1a1420', 8);
  c.restore();
}

function ghostBlocks(c: Canvas, m: Matrix, x: number, y: number, look: string, alpha: number) {
  for (const [i, j] of matrixCells(m)) drawPosedBlock(c, x + i, y + j, look, CELL, { alpha });
}

// Призрак у самой живой фигуры: их не различить, поэтому он уступает место
export function isNearFlyer(record: MoveRecord, floorY: number, ms: number, flyer: Flyer | null) {
  if (!flyer) return false;
  const { m, x, y } = replayPose(record, floorY, ms % (moveMs(record) + REPLAY_PAUSE_MS)),
    live = flyerCells(flyer);
  // над фигурой сидит сам призрак, поэтому сверху место нужно ещё на клетку
  return matrixCells(m).some(([i, j]) =>
    live.some(([lx, ly]) => Math.abs(x + i - lx) <= 1 && y + j - ly < 2 && y + j - ly > -SPIRIT_CELLS),
  );
}

function replayPose(record: MoveRecord, floorY: number, ms: number) {
  const pose = poseAt(record, Math.max(0, ms));
  return { ...pose, y: Math.min(pose.y, floorY) };
}

// Призрак повторяет ход: летит тем же путём, но не ниже места, где копия ляжет сегодня
export function drawReplay(c: Canvas, record: MoveRecord, floorY: number, ms: number, alpha: number) {
  const length = moveMs(record),
    at = ms % (length + REPLAY_PAUSE_MS);
  const poseOf = (t: number) => replayPose(record, floorY, t);
  // шлейф из прошлых положений
  for (const [back, share] of [
    [260, 0.07],
    [130, 0.12],
  ])
    if (at < length + back) {
      const { m, x, y } = poseOf(at - back);
      ghostBlocks(c, m, x, y, GLOW, alpha * share);
    }
  const { m, x, y } = poseOf(at);
  ghostBlocks(c, m, x, y, record.look, alpha * 0.36);
  const cells = matrixCells(m).map(([i, j]): Point => [x + i, y + j]);
  c.save();
  c.globalAlpha *= alpha * 0.8;
  outlineCells(c, cells, CELL, GHOST, { width: 2, dash: [3, 4] });
  c.restore();
  const top = Math.min(...cells.map(cell => cell[1]));
  drawSpirit(c, middle(cells)[0] * CELL, top * CELL + 6, 2, alpha * 0.85, ms);
}

export function drawCopyFall(
  c: Canvas,
  aim: CopyAim,
  start: Point[],
  ms: number,
  hardenMs: number,
  fallMs: number,
) {
  const harden = Math.min(1, ms / hardenMs),
    fall = easeIn(portion(ms, hardenMs, hardenMs + fallMs)),
    way = easeInOut(harden),
    from = flyerCells(aim.from),
    drop = (aim.to.y - aim.from.y) * fall,
    side = (aim.to.x - aim.from.x) * fall;
  if (fall > 0)
    // прошлые положения тянутся следом
    for (let i = 5; i > 0; i--)
      for (const [x, y] of from)
        drawPosedBlock(c, x + side * (1 - i * 0.11), y + drop * (1 - i * 0.11), GLOW, CELL, {
          alpha: 0.07 * (6 - i),
        });
  from.forEach(([x, y], i) => {
    const [sx, sy] = start[i] ?? [x, y],
      px = mix(sx, x, way) + side,
      py = mix(sy, y, way) + drop;
    drawPosedBlock(c, px, py, aim.from.look, CELL, { alpha: mix(0.45, 1, harden) });
    // твердеет: светлая корка сходит
    if (harden >= 1) return;
    c.fillStyle = GHOST;
    c.globalAlpha = 0.75 * Math.sin(harden * Math.PI);
    c.fillRect(px * CELL, py * CELL, CELL, CELL);
    c.globalAlpha = 1;
  });
}

// силуэт летит между полем и окошком: k 0 на поле, 1 в окошке
export function drawFlight(
  c: Canvas,
  record: MoveRecord,
  sector: number,
  cells: Point[],
  k: number,
  alpha = 1,
) {
  const mini = miniCells(record, sector),
    way = easeInOut(k),
    lift = Math.sin(way * Math.PI) * 70;
  mini.forEach(([mx, my], i) => {
    const [fx, fy] = fieldPoint(cells[i] ?? cells[0]);
    for (let tail = 3; tail >= 0; tail--) {
      const at = Math.max(0, way - tail * 0.05),
        size = mix(CELL, WINDOW.cell, at);
      c.save();
      c.globalAlpha *= alpha * (tail ? 0.16 : 0.9);
      c.translate(mix(fx, mx, at), mix(fy, my, at) - lift);
      drawBlock(c, 0, 0, tail ? GLOW : record.look, size);
      c.restore();
    }
  });
}

// рассыпалась: места не было
export function drawBreak(c: Canvas, aim: CopyAim, k: number) {
  flyerCells(aim.to).forEach(([x, y], i) => {
    const side = (i % 2 ? 1 : -1) * easeOut(k);
    drawPosedBlock(c, x, y, aim.to.look, CELL, {
      dx: side * 0.9,
      dy: k * k * 2.4 - easeOut(k) * 0.8,
      turn: side * 1.4,
      scaleX: 1 - k * 0.6,
      scaleY: 1 - k * 0.6,
      alpha: 1 - k,
    });
  });
}
