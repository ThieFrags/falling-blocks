/** Магнитуда: что видно на поле. Силовые линии, опилки в дырках, серая полоса, залипший блок */
import type { Point } from '../../../../domain/types';
import { reducedMotion } from '../../../common/dom';
import { easeIn, easeOut, portion, pulse } from '../motion';
import { CELL, FIELD, type Pole, headCenter } from './magnitude-layout';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const POLE_GLOW = { top: '#ff6a5c', bottom: '#5aa2ff' };

// случайное на вид, но одно и то же число: на паузе картинка стоит
export function scatter(seed: number) {
  const v = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
}

// мерцание −1…1; при уменьшенном движении горит ровно
export const flicker = (time: number, period: number) => (reducedMotion() ? 0.5 : Math.sin(time / period));

// ---------- силовые линии ----------
// up: насколько тянет верхний полюс, 0…1. Линии снаружи огибают поле, внутри идут вдоль столбцов
export function drawOuterLines(c: Canvas, time: number, up: number, power: number) {
  const way = up * 2 - 1,
    [x0, top] = headCenter('top'),
    bottom = headCenter('bottom')[1];
  c.save();
  c.lineCap = 'butt';
  c.setLineDash([10, 12]);
  c.lineDashOffset = time * 0.05 * way;
  c.strokeStyle = POLE_GLOW[up > 0.5 ? 'top' : 'bottom'];
  for (let i = 0; i < 4; i++) {
    const reach = FIELD.x + FIELD.width + 8 + i * 19;
    c.globalAlpha = (0.55 - i * 0.11) * power * Math.abs(way);
    c.lineWidth = 3 - i * 0.4;
    c.beginPath();
    c.moveTo(x0 + 84, top - 6 + i * 4);
    c.bezierCurveTo(reach + 22, top + 4, reach, top + 60 + i * 26, reach, FIELD.y + 90 + i * 30);
    c.lineTo(reach, bottom - 126 - i * 30);
    c.bezierCurveTo(reach, bottom - 60 - i * 26, reach + 22, bottom - 4, x0 + 84, bottom + 6 - i * 4);
    c.stroke();
  }
  c.restore();
}

const STREAMS = 20;
export function drawInnerLines(c: Canvas, time: number, up: number, power: number) {
  const { width, height } = FIELD,
    way = up * 2 - 1;
  c.save();
  c.fillStyle = POLE_GLOW[up > 0.5 ? 'top' : 'bottom'];
  for (let i = 0; i < STREAMS * 3; i++) {
    const speed = 40 + scatter(i) * 70,
      length = 10 + scatter(i + 90) * 26,
      run = height + length * 2,
      gone = (((time / 1000) * speed + scatter(i + 40) * run) % run) - length;
    const near = gone / height;
    c.globalAlpha = Math.max(0, 0.12 + 0.3 * near) * power * Math.abs(way);
    const y = way > 0 ? height - gone - length : gone;
    c.fillRect(((i % STREAMS) + 0.5) * (width / STREAMS) - 1, y, 2, length);
  }
  c.restore();
}

// свет у активного полюса: туда упадёт фигура
export function drawPoleGlow(c: Canvas, pole: Pole, power: number) {
  if (power <= 0) return;
  const y = pole === 'top' ? 0 : FIELD.height,
    away = pole === 'top' ? 1 : -1;
  c.save();
  c.fillStyle = POLE_GLOW[pole];
  // ступеньки вместо градиента: в стиле пикселей
  for (let i = 0; i < 5; i++) {
    c.globalAlpha = 0.07 * power;
    const depth = (5 - i) * 11;
    c.fillRect(0, Math.min(y, y + away * depth), FIELD.width, depth);
  }
  c.restore();
}

// ---------- опилки ----------
const NEEDLES = 11;
const NEEDLE_COLORS = ['#dfe5f2', '#9aa3b8', '#6c7489', '#ffc67a'];

// panic 0…1: чем ближе смена, тем сильнее дрожат. packed 0…1: сбиваются в комок, на единице это уже мусор
export function drawFilings(c: Canvas, [x, y]: Point, time: number, panic: number, packed = 0) {
  const isAwake = panic > 0 || packed > 0,
    seed = x * 31 + Math.round(y) * 17,
    shake = reducedMotion() ? 0 : panic,
    left = x * CELL,
    top = y * CELL;
  c.save();
  // до отсчёта опилки просто лежат: видно, что станет мусором, но взгляд не отвлекают
  if (!isAwake) c.globalAlpha = 0.45;
  c.fillStyle = `rgba(255, 170, 70, ${0.1 + 0.1 * panic * (1 + flicker(time, 130))})`;
  if (isAwake) c.fillRect(left + 1, top + 1, CELL - 2, CELL - 2);
  c.translate(left + CELL / 2, top + CELL / 2);
  for (let i = 0; i < NEEDLES; i++) {
    const a = scatter(seed + i),
      b = scatter(seed + i + 50),
      wild = shake * (1.8 + 2.4 * b),
      spread = 1 - easeIn(packed) * 0.65;
    c.save();
    c.translate(
      ((a - 0.5) * (CELL - 8) + Math.sin(time / 23 + i * 2.1) * wild) * spread,
      ((b - 0.5) * (CELL - 8) + Math.cos(time / 19 + i * 3.7) * wild) * spread,
    );
    c.rotate((a - 0.5) * 1.5 + Math.sin(time / 47 + i) * 0.35 * shake + packed * 5 * (b - 0.5));
    c.fillStyle = NEEDLE_COLORS[i % NEEDLE_COLORS.length];
    c.fillRect(-1, -4, 2, 8 + 3 * b);
    c.restore();
  }
  c.restore();
}

// ---------- серая полоса ----------
// сплошной лист металла поверх блоков ряда; dy: сдвиг ряда в клетках
export function drawStrip(c: Canvas, line: number, dy = 0) {
  const y = (line + dy) * CELL,
    { width } = FIELD;
  c.save();
  c.fillStyle = '#7d8598';
  c.fillRect(0, y + 1, width, CELL - 2);
  c.fillStyle = '#b4bccd';
  c.fillRect(0, y + 1, width, 4);
  c.fillStyle = '#9aa3b6';
  c.fillRect(0, y + 5, width, 6);
  c.fillStyle = '#565d70';
  c.fillRect(0, y + CELL - 5, width, 4);
  for (let x = 0; x < width; x += CELL) {
    // швы, заклёпки и предупреждающие косые полосы
    c.fillStyle = '#4b5164';
    c.fillRect(x, y + 5, 2, CELL - 10);
    c.fillStyle = '#e3e8f3';
    c.fillRect(x + 6, y + 8, 4, 4);
    c.fillStyle = '#4b5164';
    c.fillRect(x + 8, y + 10, 2, 2);
    c.fillStyle = '#8c94a7';
    for (let i = 0; i < 3; i++) c.fillRect(x + 15 + i * 2, y + 18 - i * 3, 6, 3);
  }
  c.restore();
}

// трещина бежит от краёв к середине, потом вспыхивает; side: с какой стороны собранный ряд
export function drawCrack(c: Canvas, line: number, k: number, side: number) {
  const steps = 40,
    run = portion(k, 0.05, 0.6),
    heat = portion(k, 0.55, 1),
    { width } = FIELD,
    edge = side < 0 ? 0 : CELL;
  const height = (i: number) => (line + 0.5 + (scatter(i + line * 7) - 0.5) * 0.7) * CELL;
  c.save();
  c.lineWidth = 3 + heat * 3;
  for (const [color, dy] of [
    ['#1a1420', 0],
    [heat > 0 ? '#fff3b0' : '#ff9d2e', -1],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = dy ? 1.5 + heat * 3 : 5;
    c.beginPath();
    for (const flip of [false, true])
      for (let i = 0; i <= (steps / 2) * run; i++) {
        const x = ((flip ? steps - i : i) / steps) * width;
        if (i) c.lineTo(x, height(flip ? steps - i : i) + dy);
        else c.moveTo(x, height(flip ? steps : 0) + dy);
        // отростки к соседнему ряду
        if (i % 4 === 2) {
          c.lineTo(x + 6, line * CELL + edge);
          c.moveTo(x, height(flip ? steps - i : i) + dy);
        }
      }
    c.stroke();
  }
  c.globalAlpha = heat * 0.5;
  c.fillStyle = '#ffffff';
  c.fillRect(0, line * CELL, width, CELL);
  c.restore();
}

// собранный ряд вспыхивает от середины к краям
export function drawLitRow(c: Canvas, line: number, k: number) {
  const reach = easeOut(portion(k, 0, 0.7)) * (FIELD.width / 2);
  c.save();
  c.globalAlpha = 0.45 + 0.45 * k;
  c.fillStyle = '#ffffff';
  c.fillRect(FIELD.width / 2 - reach, line * CELL, reach * 2, CELL);
  c.restore();
}

// ---------- залипший блок ----------
// скобы сходятся к клетке; grip 0…1: только отметка или держит намертво
export function drawClamp(c: Canvas, x: number, y: number, time: number, grip: number, wall: Pole) {
  const strain = reducedMotion() ? 0 : Math.sin(time / 28) * grip,
    gap = 3 + (1 - grip) * (3 + 2 * flicker(time, 170)),
    left = x * CELL,
    top = y * CELL;
  c.save();
  c.translate(left + strain, top);
  c.fillStyle = `rgba(255, 225, 74, ${0.16 + 0.14 * flicker(time, 120)})`;
  c.fillRect(0, 0, CELL, CELL);
  const long = 9;
  for (const [color, grow] of [
    ['#1a0d18', 2],
    ['#ffe14a', 0],
  ] as const) {
    c.fillStyle = color;
    for (const sx of [0, 1])
      for (const sy of [0, 1]) {
        const cx = sx ? CELL + gap - 4 : -gap,
          cy = sy ? CELL + gap - 4 : -gap;
        c.fillRect(cx - grow, cy - (sy ? long - 4 : 0) - grow, 4 + grow * 2, long + grow * 2);
        c.fillRect(cx - (sx ? long - 4 : 0) - grow, cy - grow, long + grow * 2, 4 + grow * 2);
      }
  }
  // разряд между блоком и стеной
  if (grip > 0) {
    const edge = wall === 'top' ? 0 : CELL;
    c.strokeStyle = '#fff7b8';
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i <= 8; i++) {
      const px = (i / 8) * CELL * 2 - CELL / 2,
        jag = scatter(i + (reducedMotion() ? 0 : Math.floor(time / 70) * 9)) * 9;
      const py = edge + (wall === 'top' ? jag : -jag);
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.globalAlpha = grip;
    c.stroke();
  }
  c.restore();
}

// ---------- перелёт ----------
export function drawSpeedLines(c: Canvas, cells: Point[], offset: number, way: number, k: number) {
  const power = pulse(k);
  c.save();
  for (const [x, y] of cells) {
    const from = scatter(x * 3 + y),
      length = CELL * (1.5 + 3 * from) * power;
    c.globalAlpha = 0.35 * power;
    c.fillStyle = POLE_GLOW[way < 0 ? 'top' : 'bottom'];
    const top = (y + offset + (way < 0 ? 1 : 0)) * CELL;
    c.fillRect(x * CELL + 4 + from * 14, way < 0 ? top : top - length, 3, length);
  }
  c.restore();
}
