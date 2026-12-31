/** чертёж поверх поля: опоры, будущие приёмы, риски укладок, предсказание */
import type { Point } from '../../../../domain/types';
import { type ArenaField, blocksWhere } from '../../../../domain/arena/field';
import type { ForecastBlock } from '../../../../domain/arena/mechanics/collapse-forecast';
import { wouldCutPiece } from '../../../../domain/arena/mechanics/ledges';
import { type Section, isInSection, sectionCuts } from '../../../../domain/arena/mechanics/section-shift';
import type { PlannedWork } from '../../../../domain/arena/mechanics/work-plan';
import type { Outlook } from '../../../../domain/mechanics/legends/architect/architect-outlook';
import type { Work } from '../../../../domain/mechanics/legends/architect/architect-works';
import { drawPosedBlock, outlineCells } from '../arena-painter';
import { mix, portion } from '../motion';
import { CELL, FIELD, WORK_COLORS } from './architect-layout';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const BEAM = 7;

// соседние клетки одного ряда одним пролётом: [x, длина]
function spans(cells: Point[]) {
  const columns = cells.map(([x]) => x).sort((a, b) => a - b),
    found: [number, number][] = [];
  for (const x of columns) {
    const last = found.at(-1);
    if (last && last[0] + last[1] === x) last[1]++;
    else found.push([x, 1]);
  }
  return found;
}

// Балка из двух полок с раскосами. shift: сдвиг в точках
export function drawDeck(c: Canvas, cells: Point[], { shift = 0, danger = 0, isRolling = false } = {}) {
  if (!cells.length) return;
  const y = (cells[0][1] + 1) * CELL;
  for (const [x, length] of spans(cells)) {
    const left = x * CELL + shift,
      width = length * CELL;
    c.fillStyle = '#120c16';
    c.fillRect(left - 1, y - 3, width + 2, BEAM + 5);
    c.fillStyle = '#e9f1ff';
    c.fillRect(left, y - 2, width, 3);
    c.fillStyle = '#5f86cf';
    c.fillRect(left, y + 1, width, BEAM - 1);
    c.fillStyle = '#c7d8f7';
    for (let k = 0; k < width; k += 10) {
      c.fillRect(left + k, y + 1, 2, BEAM - 1);
      c.fillRect(left + k + 4, y + 3, 3, 2);
    }
    c.fillRect(left, y + BEAM - 1, width, 1);
    if (danger) {
      c.save();
      c.globalAlpha *= danger;
      for (let k = 0; k < width; k += 12) {
        c.fillStyle = '#ff5a3c';
        c.fillRect(left + k, y - 2, 6, BEAM + 1);
        c.fillStyle = '#ffe9c9';
        c.fillRect(left + k + 6, y - 2, 6, BEAM + 1);
      }
      c.restore();
    }
    c.fillStyle = '#ffc928';
    c.fillRect(left, y - 3, 4, BEAM + 3);
    c.fillRect(left + width - 4, y - 3, 4, BEAM + 3);
    if (isRolling)
      for (let k = 12; k < width; k += CELL) {
        c.fillStyle = '#120c16';
        c.fillRect(left + k - 1, y + BEAM - 1, 8, 6);
        c.fillStyle = '#ffc928';
        c.fillRect(left + k, y + BEAM, 6, 4);
      }
  }
}

function chevron(c: Canvas, x: number, y: number, size: number, dx: number, dy: number) {
  c.beginPath();
  c.moveTo(x - dx * size - dy * size, y - dy * size - dx * size);
  c.lineTo(x, y);
  c.lineTo(x - dx * size + dy * size, y - dy * size + dx * size);
  c.stroke();
}

// Риски: сколько укладок осталось. Прошедшие остаются бледными, последняя мигает
function drawNotches(c: Canvas, x: number, y: number, item: PlannedWork<Work>, time: number) {
  const color = WORK_COLORS[item.work.kind],
    side = item.work.kind === 'bridge' ? Math.sign(item.work.dx) : 0,
    width = item.notice * 12 + 6;
  c.fillStyle = '#0b1430e8';
  c.fillRect(x - width / 2 - (side < 0 ? 30 : 0), y, width + (side ? 30 : 0), 20);
  if (side) {
    c.strokeStyle = color;
    c.lineWidth = 3;
    const run = ((time / 600) % 1) * 5;
    for (const i of [0, 1]) chevron(c, x + side * (width / 2 + 10 + i * 9 + run), y + 10, 5, side, 0);
  }
  for (let i = 0; i < item.notice; i++) {
    const isLeft = i < item.locks;
    c.globalAlpha = isLeft ? (item.locks === 1 && time % 500 < 200 ? 0.55 : 1) : 0.22;
    c.fillStyle = isLeft ? color : '#ffffff';
    c.fillRect(x - width / 2 + 6 + i * 12, y + 3, 6, 14);
  }
  c.globalAlpha = 1;
}

const middleOf = (cells: Point[]) => {
  const xs = cells.map(([x]) => x);
  return ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * CELL;
};

// пунктирная рамка балки; k: сколько уже начерчено
function sketchBeam(c: Canvas, cells: Point[], color: string, k: number) {
  if (!cells.length) return;
  const y = (cells[0][1] + 1) * CELL,
    left = Math.min(...cells.map(([x]) => x)) * CELL,
    right = (Math.max(...cells.map(([x]) => x)) + 1) * CELL,
    edge = mix(left, right, k);
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.setLineDash([7, 5]);
  for (const [x, length] of spans(cells)) {
    const width = Math.min(length * CELL, edge - x * CELL);
    if (width > 0) c.strokeRect(x * CELL, y - 3, width, BEAM + 3);
  }
  c.setLineDash([]);
}

// стрелки вниз под клетками, которые потеряют опору
function markDrop(c: Canvas, cells: Point[], color: string, time: number) {
  c.strokeStyle = color;
  c.lineWidth = 3;
  const run = ((time / 500) % 1) * 8;
  for (const [x, y] of cells) chevron(c, (x + 0.5) * CELL, (y + 1) * CELL + 36 + run, 5, 0, 1);
}

// Полоса, которая уедет целиком: заливка, рельсы и зажимы за краями поля. Опора так не выглядит никогда
export function drawSection(c: Canvas, { top, rows, dx }: Section, time: number, k: number, offset = 0) {
  const y = top * CELL,
    height = rows * CELL,
    side = Math.sign(dx),
    color = WORK_COLORS.shift,
    reach = FIELD.width * k;
  c.save();
  c.translate(offset, 0);
  c.fillStyle = color + '1c';
  c.fillRect(0, y, reach, height);
  for (const edge of [y, y + height]) {
    c.fillStyle = '#120c16';
    c.fillRect(-10, edge - 4, reach + 20, 8);
    c.fillStyle = color;
    c.fillRect(-10, edge - 2, reach + 20, 4);
  }
  // зажимы: видно, что едет слой, а не балка
  for (const x of [-14, FIELD.width + 2]) {
    if (x > reach + 2) continue;
    c.fillStyle = '#120c16';
    c.fillRect(x - 1, y - 7, 14, height + 14);
    c.fillStyle = color;
    c.fillRect(x + 1, y - 5, 10, height + 10);
    c.strokeStyle = '#120c16';
    c.lineWidth = 3;
    const run = ((time / 420) % 1) * 14 * side;
    for (const v of [0.25, 0.5, 0.75]) chevron(c, x + 6 + side * 3 + run * 0.15, y + height * v, 4, side, 0);
  }
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  const run = ((time / 700) % 1) * CELL * 2 * side;
  for (let x = CELL; x < reach; x += CELL * 2)
    for (const edge of [y, y + height]) {
      const at = x + run;
      if (at > 4 && at < reach - 4) chevron(c, at, edge, 4, side, 0);
    }
  c.restore();
}

// Блоки крайнего столбца появятся с другой стороны: бледные копии ждут за краем
function drawCarried(c: Canvas, field: ArenaField, section: Section) {
  const isRight = section.dx > 0,
    edge = isRight ? field.width - 1 : 0;
  for (const block of blocksWhere(field, (_, x, y) => x === edge && isInSection(section, y)))
    drawPosedBlock(c, isRight ? -1 : field.width, block.y, block.look, CELL, {
      alpha: 0.5,
      scaleX: 0.62,
      scaleY: 0.62,
      dx: isRight ? 0.02 : 0,
    });
}

// зубья по границе там, где фигура распадётся
export function drawCuts(c: Canvas, cuts: Point[], time: number) {
  for (const [x, y] of cuts) {
    const left = x * CELL,
      at = (y + 1) * CELL,
      jump = Math.sin(time / 90) * 1.5;
    c.beginPath();
    for (let i = 0; i <= 6; i++) c.lineTo(left - 3 + i * 6, at + (i % 2 ? 6 : -6) + jump);
    c.lineJoin = 'miter';
    c.strokeStyle = '#120c16';
    c.lineWidth = 7;
    c.stroke();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 3;
    c.stroke();
  }
}

// k: насколько чертёж уже нарисован
export function drawPlan(c: Canvas, field: ArenaField, plan: PlannedWork<Work>[], time: number, k: number) {
  // там, где стоит фигура насквозь, опоры не будет
  const whole = (cells: Point[]) => cells.filter(cell => !wouldCutPiece(field, cell));
  for (const item of plan) {
    const { work, locks } = item,
      color = WORK_COLORS[work.kind];
    if (work.kind === 'shift') {
      drawSection(c, work.section, time, k);
      drawCarried(c, field, work.section);
      if (k === 1) drawCuts(c, sectionCuts(field, work.section), time);
      drawNotches(c, FIELD.width / 2, work.section.top * CELL - 8, item, time);
      continue;
    }
    const y = (work.cells[0]?.[1] + 1) * CELL;
    if (work.kind === 'scaffold') sketchBeam(c, whole(work.cells), color, k);
    if (work.kind === 'bridge') {
      const { cells, dx } = work,
        moved = cells.map(([x, row]): Point => [x + dx, row]).filter(([x]) => x >= 0 && x < field.width);
      sketchBeam(c, whole(moved), color, k);
      markDrop(
        c,
        cells.filter(([x]) => !moved.some(([to]) => to === x)),
        color,
        time,
      );
    }
    if (work.kind === 'demolish' && locks === 1) markDrop(c, work.cells, color, time);
    drawNotches(c, middleOf(work.cells), y + 9, item, time);
  }
}

// блоки одной фигуры, которые переехали одинаково, обводим вместе
function groups<B extends ForecastBlock>(blocks: B[]) {
  const found = new Map<string, B[]>();
  for (const block of blocks) {
    const key = `${block.piece < 0 ? `${block.x},${block.y}` : block.piece}:${block.x - block.fromX}:${block.y - block.fromY}`;
    found.set(key, [...(found.get(key) ?? []), block]);
  }
  return [...found.values()];
}

// Куда упадёт то, что сейчас потеряет опору, золотом клетки собранных рядов. То, что осядет потом,
// когда ряды сгорят, видно только в рентгене, а здесь остаются лишь клетки, которые соберут следующую волну
export function drawGhosts(c: Canvas, { blocks, locks }: Outlook, time: number) {
  c.save();
  c.globalAlpha = locks === 1 ? 1 : 0.4;
  const falling = blocks
      .filter(b => b.landY !== b.fromY)
      .map(b => ({ ...b, y: b.landY, isGold: b.isCleared && b.y === b.landY })),
    later = blocks
      .filter(b => b.isCleared && b.landY === b.fromY && b.y !== b.fromY)
      .map(b => ({ ...b, isGold: true }));
  for (const group of [...groups(falling), ...groups(later)]) {
    const cells = group.map(({ x, y }): Point => [x, y]);
    for (const { x, y, isGold } of group) {
      c.fillStyle = isGold ? '#ffd23f40' : '#ffffff14';
      c.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
    outlineCells(c, cells, CELL, '#120c16', { width: 5 });
    outlineCells(c, cells, CELL, group.some(b => b.isGold) ? '#ffe27a' : '#ffffff', { dash: [6, 5] });
  }
  if (locks === 1) {
    const rows = new Set(blocks.filter(b => b.isCleared).map(b => b.y));
    c.fillStyle = '#ffd23f';
    for (const y of rows) {
      const glow = 3 + Math.sin(time / 160 + y) * 1.5;
      c.fillRect(-5, y * CELL + 4, glow, CELL - 8);
      c.fillRect(FIELD.width + 5 - glow, y * CELL + 4, glow, CELL - 8);
    }
  }
  c.restore();
}

// Рентген: поле гаснет, вместо него готовая постройка. scan: насколько прошёл луч сверху вниз
export function drawXray(c: Canvas, { blocks }: Outlook, scan: number) {
  const edge = FIELD.height * scan;
  c.save();
  c.beginPath();
  c.rect(0, 0, FIELD.width, edge);
  c.clip();
  c.fillStyle = '#0b2560e6';
  c.fillRect(0, 0, FIELD.width, FIELD.height);
  c.fillStyle = '#ffffff12';
  for (let x = 0; x <= FIELD.width; x += CELL / 2) c.fillRect(x, 0, 1, FIELD.height);
  for (let y = 0; y <= FIELD.height; y += CELL / 2) c.fillRect(0, y, FIELD.width, 1);
  // сгоревшие только контуром: их места тут же займёт то, что упадёт следом
  for (const group of groups(blocks.filter(block => block.isCleared)))
    outlineCells(
      c,
      group.map(({ x, y }): Point => [x, y]),
      CELL,
      '#ffe27a90',
      { dash: [4, 4] },
    );
  for (const group of groups(blocks.filter(block => !block.isCleared))) {
    const [first] = group,
      hasMoved = first.x !== first.fromX || first.y !== first.fromY;
    for (const { x, y, look } of group) drawPosedBlock(c, x, y, look, CELL, { alpha: hasMoved ? 1 : 0.5 });
    outlineCells(
      c,
      group.map(({ x, y }): Point => [x, y]),
      CELL,
      hasMoved ? '#ffffff' : '#7fb2ff80',
    );
  }
  c.restore();
  if (scan >= 1) return;
  c.fillStyle = '#dff0ff';
  c.fillRect(-6, edge - 2, FIELD.width + 12, 3);
}

// Проиграл: постройка превращается в чертёж под снос, снизу вверх
export function sketchBlocks(c: Canvas, field: ArenaField, k: number) {
  const from = field.height * (1 - k);
  for (const { x, y, look } of blocksWhere(field, (_, __, row) => row >= from)) {
    const fade = portion(y - from, 0, 3);
    c.globalAlpha = fade;
    c.fillStyle = '#123a86';
    c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    c.fillStyle = look.startsWith('#') ? look : '#9cc2ff';
    c.fillRect(x * CELL + 3, y * CELL + 3, CELL - 6, 2);
    c.fillRect(x * CELL + 3, y * CELL + CELL - 5, CELL - 6, 2);
    c.fillRect(x * CELL + 3, y * CELL + 3, 2, CELL - 6);
    c.fillRect(x * CELL + CELL - 5, y * CELL + 3, 2, CELL - 6);
  }
  c.globalAlpha = 1;
}
