/** Пожиратель фигур: разметка поля: пасть, метки ловушки, места падения и прыжка, пузырь с заказом */
import type { Point } from '../../../../domain/types';
import { EATER } from '../../../../domain/config/modes/legend-eater';
import { COLORS, SHAPES } from '../../../../domain/config/shared/piece-shapes';
import { plural } from '../../../../domain/common/utils';
import { type Direction, vectorOf } from '../../../../domain/arena/direction';
import { type ArenaField, isInside, copyField } from '../../../../domain/arena/field';
import { flyerCells, landingOf, place } from '../../../../domain/arena/flight';
import { matrixCells } from '../../../../domain/arena/legend';
import { bodyCells } from '../../../../domain/arena/mechanics/body-in-field';
import { type ColumnDrop, landDrops } from '../../../../domain/arena/mechanics/column-drops';
import { touches } from '../../../../domain/arena/mechanics/piece-reach';
import { trapMarks } from '../../../../domain/arena/mechanics/side-trap';
import {
  type EaterBattle,
  foresee,
  isLastBite,
  isReadyToSnag,
  openMouth,
} from '../../../../domain/mechanics/legends/eater/eater-state';
import { DISPLAY_FONT, TEXT_FONT } from '../../../common/fonts';
import { drawBlock } from '../../field/block';
import { drawLanding, outlineCells } from '../arena-painter';
import { reducedMotion } from '../../../common/dom';
import { CELL, sway } from './eater-stage';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const GOOD = '#8dff9a';
const BAD = '#ff5d6c';
const SNARE = '#ffd166';
const PAPER = '#fff6e4';
const INK = '#2a0f1f';
// мигание предупреждений; при уменьшенном движении горят ровно
const wave = (time: number, ms: number) => (reducedMotion() ? 1 : 0.5 + Math.sin(time / ms) * 0.5);

const chevron = (c: Canvas, x: number, y: number, size: number, dir: Direction, color: string) => {
  const [dx, dy] = vectorOf(dir);
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x - dx * size - dy * size, y - dy * size - dx * size);
  c.lineTo(x, y);
  c.lineTo(x - dx * size + dy * size, y - dy * size + dx * size);
  c.stroke();
};
const TOWARD: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };

// подсвеченная пасть: стрелки бегут внутрь
export function drawMouth(c: Canvas, battle: EaterBattle, time: number) {
  const cells = openMouth(battle).filter(([x, y]) => isInside(battle.field, x, y));
  if (!cells.length) return;
  const verdict = foresee(battle),
    color =
      isReadyToSnag(battle) && verdict !== 'wrong'
        ? SNARE
        : verdict === 'right'
          ? GOOD
          : verdict
            ? BAD
            : '#ff8fb0',
    dir = TOWARD[battle.side],
    [dx, dy] = vectorOf(dir);
  c.save();
  c.fillStyle = color + (verdict ? '55' : '33');
  for (const [x, y] of cells) c.fillRect(x * CELL, y * CELL, CELL, CELL);
  outlineCells(c, cells, CELL, color, { width: 2 });
  const run = reducedMotion() ? 0 : ((time / 700) % 1) * 12 - 6;
  c.globalAlpha = 0.9;
  for (const [x, y] of cells)
    chevron(c, (x + 0.5) * CELL + dx * run, (y + 0.5) * CELL + dy * run + (dy ? 3 * dy : 0), 6, dir, color);
  c.restore();
}

// Метки ловушки: капканы по бокам. Последняя открытая мигает чаще
export function drawTrapMarks(c: Canvas, battle: EaterBattle, time: number) {
  const { field, body, flyer } = battle,
    marks = trapMarks(field, body),
    left = marks.filter(mark => !mark.isShut).length,
    landing = flyer ? flyerCells(landingOf(field, flyer)) : [];
  for (const { side, cell, isShut } of marks) {
    const [x, y] = cell;
    if (!isInside(field, x, y) || (battle.order && side === battle.side)) continue;
    const willShut = !isShut && touches([cell], landing),
      size = CELL / 2 - 4 - (isShut || willShut ? 0 : wave(time, left === 1 ? 110 : 260) * 3),
      [mx, my] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    c.save();
    c.globalAlpha = isShut ? 0.75 : battle.order && !isLastBite(battle) ? 0.65 : 1;
    c.strokeStyle = isShut ? '#ffffff' : willShut ? GOOD : SNARE;
    c.lineWidth = isShut ? 2 : 3;
    c.beginPath();
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        c.moveTo(mx + sx * size, my + sy * (size - 6));
        c.lineTo(mx + sx * size, my + sy * size);
        c.lineTo(mx + sx * (size - 6), my + sy * size);
      }
    if (isShut) {
      // метка погасла: галочка на блоке
      c.moveTo(mx - 5, my);
      c.lineTo(mx - 1, my + 4);
      c.lineTo(mx + 6, my - 5);
    }
    c.stroke();
    if (!isShut) {
      c.fillStyle = willShut ? GOOD : SNARE;
      c.fillRect(mx - 3, my - 3, 6, 6);
    }
    c.restore();
  }
}

// сюда прыгнет: силуэт и след
export function drawJumpSpot(c: Canvas, battle: EaterBattle, time: number) {
  const { nextSpot, body, rest } = battle;
  if (!nextSpot || (!rest && !isLastBite(battle))) return;
  const [x, y] = nextSpot,
    // в последней стадии прыгнет, как только накормят
    isSoon = rest ? rest.left === 1 : foresee(battle) === 'right',
    cells = bodyCells({ ...body, x, y });
  c.save();
  c.globalAlpha = isSoon ? 0.6 + wave(time, 140) * 0.4 : 0.6;
  c.fillStyle = '#c79bff1c';
  for (const [cx, cy] of cells) c.fillRect(cx * CELL, cy * CELL, CELL, CELL);
  outlineCells(c, cells, CELL, '#c79bff', { dash: [7, 6], width: 2 });
  // отпечатки двух лап
  c.fillStyle = '#c79bff';
  for (const side of [0.9, 2.1]) {
    const px = (x + side) * CELL,
      py = (y + 1.8) * CELL;
    c.beginPath();
    c.ellipse(px, py, 8, 6, 0, 0, Math.PI * 2);
    c.fill();
    for (const toe of [-8, 0, 8]) c.fillRect(px + toe - 2, py - 13 + Math.abs(toe) * 0.35, 5, 5);
  }
  c.restore();
}

function drawDrops(
  c: Canvas,
  field: ArenaField,
  drops: ColumnDrop[],
  color: string,
  isSoon: boolean,
  time: number,
) {
  const parts = landDrops(field, drops, EATER.topRows);
  c.save();
  c.globalAlpha = isSoon ? 0.7 + wave(time, 120) * 0.3 : 0.5;
  for (const part of parts) {
    const cells = part.map(({ x, y }): Point => [x, y]),
      left = Math.min(...cells.map(cell => cell[0])),
      top = Math.min(...cells.map(cell => cell[1])),
      right = Math.max(...cells.map(cell => cell[0])) + 1;
    if (isSoon) {
      c.fillStyle = color + '1c';
      c.fillRect(left * CELL, 0, (right - left) * CELL, top * CELL);
    }
    c.fillStyle = color + '38';
    for (const [x, y] of cells) c.fillRect(x * CELL + 3, y * CELL + 3, CELL - 6, CELL - 6);
    // сам кусок просвечивает: красную палочку не спутать с красной меткой мусора
    c.save();
    c.globalAlpha *= 0.45;
    for (const { x, y, look } of part) drawBlock(c, x, y, look, CELL);
    c.restore();
    outlineCells(c, cells, CELL, color, { dash: [4, 4], width: 2 });
    // стрелки над стаканом: откуда полетит
    for (let x = left; x < right; x++)
      chevron(c, (x + 0.5) * CELL, -5 + (isSoon ? wave(time, 120) * 3 : 0), 6, 'down', color);
  }
  c.restore();
}

// Падать будет уже после укладки: показываем, куда ляжет вместе с фигурой, если сбросить её сейчас
function fieldAfterDrop(battle: EaterBattle) {
  const { field, flyer } = battle;
  if (!flyer || foresee(battle)) return field;
  const later = copyField(field);
  place(later, landingOf(field, flyer));
  return later;
}

export function drawWarnings(c: Canvas, battle: EaterBattle, time: number) {
  if (!battle.order && !battle.meals.length) return;
  const field = fieldAfterDrop(battle);
  if (battle.order) drawDrops(c, field, battle.spits, BAD, battle.order.left === 1, time);
  for (const meal of battle.meals) drawDrops(c, field, meal.drops, meal.look, meal.left === 1, time);
}

// место посадки: видно, проглотит ли, до сброса
export function drawVerdict(c: Canvas, battle: EaterBattle) {
  const verdict = foresee(battle),
    { flyer, field } = battle;
  if (!verdict || !flyer) {
    drawLanding(c, battle, CELL);
    return;
  }
  const color = verdict === 'right' ? GOOD : BAD,
    cells = flyerCells(landingOf(field, flyer));
  c.save();
  c.fillStyle = color + '30';
  for (const [x, y] of cells) c.fillRect(x * CELL, y * CELL, CELL, CELL);
  outlineCells(c, cells, CELL, color, {
    width: 3,
    dash: verdict === 'right' ? [] : [6, 4],
  });
  c.restore();
}

// подпись поверх тела: сама фигура часто ложится ему на голову
export function drawVerdictWord(c: Canvas, battle: EaterBattle, time: number) {
  const verdict = foresee(battle);
  if (!verdict) return;
  const cells = flyerCells(landingOf(battle.field, battle.flyer!));
  const [x, y] = cells.reduce(
    ([sx, sy], [cx, cy]) => [sx + (cx + 0.5) / cells.length, sy + (cy + 0.5) / cells.length],
    [0, 0],
  );
  c.save();
  c.font = `11px ${DISPLAY_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 4;
  c.strokeStyle = INK;
  c.fillStyle = verdict === 'right' ? GOOD : BAD;
  const label = verdict !== 'right' ? 'ФУ' : isReadyToSnag(battle) ? 'ДАВИСЬ' : 'НЯМ',
    top = y * CELL + sway(time / 160) * 1.5;
  c.strokeText(label, x * CELL, top);
  c.fillText(label, x * CELL, top);
  c.restore();
}

// ---------- пузырь ----------
const BUBBLE = { width: 74, height: 84 };
const PIP_GAP = 15;

// Рядом со стаканом, на высоте головы: над самим боссом он закрыл бы пасть и место посадки
export function drawBubble(c: Canvas, battle: EaterBattle, time: number) {
  const { body, field, order, rest } = battle;
  if (battle.status !== 'play' || (!order && !rest)) return;
  const isLeft = body.x + body.width / 2 < field.width / 2,
    x = isLeft ? -BUBBLE.width - 7 : field.width * CELL + 7,
    y = Math.max(0, body.y * CELL - 46),
    left = order?.left ?? rest!.left,
    isUrgent = left === 1,
    edge = order && isUrgent ? BAD : INK;
  c.save();
  // мысли тянутся к голове
  const from = isLeft ? x + BUBBLE.width : x,
    headX = isLeft ? body.x * CELL + 14 : (body.x + body.width) * CELL - 14,
    headY = body.y * CELL + 10;
  for (const [k, r] of [
    [0.06, 6],
    [0.32, 4.5],
    [0.58, 3.5],
  ]) {
    c.globalAlpha = 0.85 - k * 0.5;
    c.fillStyle = PAPER;
    c.beginPath();
    c.arc(
      from + (headX - from) * k,
      y + BUBBLE.height - 22 + (headY - y - BUBBLE.height + 22) * k,
      r,
      0,
      Math.PI * 2,
    );
    c.fill();
  }
  c.globalAlpha = 1;
  if (isUrgent && order) c.translate(sway(time / 45) * 1.5, 0);
  c.fillStyle = edge;
  c.fillRect(x + 4, y, BUBBLE.width - 8, BUBBLE.height);
  c.fillRect(x, y + 4, BUBBLE.width, BUBBLE.height - 8);
  c.fillStyle = PAPER;
  c.fillRect(x + 4, y + 3, BUBBLE.width - 8, BUBBLE.height - 6);
  c.fillRect(x + 3, y + 4, BUBBLE.width - 6, BUBBLE.height - 8);
  const middle = x + BUBBLE.width / 2;
  if (order) drawWish(c, order.t, middle, y + 27, time);
  else drawLeap(c, middle, y + 27, battle.nextSpot !== null);
  // тарелочки: по одной за каждый оставшийся ход
  for (let i = 0; i < left; i++) {
    const px = middle + (i - (left - 1) / 2) * PIP_GAP;
    c.fillStyle = INK;
    c.fillRect(px - 5, y + 53, 10, 6);
    c.fillStyle = order && isUrgent ? BAD : order ? '#6dbb5a' : '#a67be0';
    c.fillRect(px - 4, y + 54, 8, 4);
  }
  c.font = `600 11px ${TEXT_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = INK;
  c.fillText(plural(left, 'ход', 'хода', 'ходов'), middle, y + 71);
  c.restore();
}

function drawWish(c: Canvas, t: number, x: number, y: number, time: number) {
  const cells = matrixCells(SHAPES[t]),
    size = 15,
    top = Math.min(...cells.map(cell => cell[1])),
    wide = Math.max(...cells.map(cell => cell[0])) + 1,
    high = Math.max(...cells.map(cell => cell[1])) - top + 1;
  c.save();
  c.translate(x - (wide * size) / 2, y - (high * size) / 2 + sway(time / 300) * 1.5);
  c.fillStyle = INK;
  for (const [i, j] of cells) c.fillRect(i * size - 2, (j - top) * size - 2, size + 4, size + 4);
  for (const [i, j] of cells) drawBlock(c, i, j - top, COLORS[t], size);
  c.restore();
}

// пасть закрыта: дугой показано, что скоро прыгнет; крестик, если некуда
function drawLeap(c: Canvas, x: number, y: number, hasSpot: boolean) {
  c.save();
  c.strokeStyle = '#7b4fc4';
  c.lineWidth = 4;
  c.beginPath();
  if (hasSpot) {
    c.arc(x, y + 8, 19, Math.PI, Math.PI * 1.9);
    c.stroke();
    chevron(c, x + 19, y + 9, 7, 'down', '#7b4fc4');
  } else {
    for (const s of [-1, 1]) {
      c.moveTo(x - 9, y - 9 * s);
      c.lineTo(x + 9, y + 9 * s);
    }
    c.stroke();
  }
  c.restore();
}
