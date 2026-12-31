/** Сингулярность: метки вокруг куба. Счётчик оболочки, готовые грани, клетка глаза, предупреждения */
import type { Point } from '../../../../domain/types';
import { DIRECTIONS, type Direction, quarterOf, vectorOf } from '../../../../domain/arena/direction';
import { blockAt } from '../../../../domain/arena/field';
import { type Core, cornerCells, faceCells, shellCells } from '../../../../domain/arena/mechanics/core-body';
import { grownCore } from '../../../../domain/arena/mechanics/grow-core';
import { readyFaces } from '../../../../domain/arena/mechanics/ready-faces';
import { SINGULARITY } from '../../../../domain/config/modes/legend-singularity';
import type {
  Quarter,
  SingularityBattle,
} from '../../../../domain/mechanics/legends/singularity/singularity-state';
import { outlineCells } from '../arena-painter';
import { drawDraught, drawIntake } from '../effects/suction';
import { easeOut, progressOf, pulse } from '../motion';
import { CELL, MINT, STAGES } from './looks';
import { type Scene, centerOf, facePoint } from './scene';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;
const TICK = 3; // толщина деления

// Счётчик оболочки: деление на ребре куба горит, если клетка контура напротив занята
export function drawTally(c: Canvas, scene: Scene, battle: SingularityBattle) {
  const { field, core, phase } = battle,
    { motions } = scene,
    [left, top, side] = [core.x * CELL, core.y * CELL, core.size * CELL];
  const light = ([x, y]: Point) => {
    const isTaken = blockAt(field, x, y) !== null;
    c.fillStyle = isTaken ? MINT : STAGES[phase].light;
    c.globalAlpha = isTaken ? 0.95 : 0.22;
  };
  // вмятая грань ушла внутрь: её деления висели бы в воздухе
  const dented = motions.list.find(m => m.id === 'faceEcho')?.data as { dirs: Direction[] } | undefined;
  for (const dir of DIRECTIONS.filter(d => !dented?.dirs.includes(d)))
    for (const [x, y] of faceCells(core, dir)) {
      light([x, y]);
      if (dir === 'down' || dir === 'up')
        c.fillRect(x * CELL + 4, dir === 'down' ? top : top + side - TICK, CELL - 8, TICK);
      else c.fillRect(dir === 'right' ? left : left + side - TICK, y * CELL + 4, TICK, CELL - 8);
    }
  for (const [x, y] of cornerCells(core)) {
    light([x, y]);
    c.fillRect(x < core.x ? left : left + side - 6, y < core.y ? top : top + side - 6, 6, 6);
  }
  for (const dir of readyFaces(field, core)) drawReady(c, scene, core, dir);
  c.globalAlpha = 1;
}

// готовая грань светится и ждёт разрядки, по ряду бежит блик
function drawReady(c: Canvas, { motions }: Scene, core: Core, dir: Direction) {
  const cells = faceCells(core, dir),
    beat = 0.5 + 0.5 * Math.sin(motions.time / 260),
    run = ((motions.time / 1200) % 1) * (cells.length + 3) - 1.5,
    flash = progressOf(motions, `ready-${dir}`) ?? 1;
  c.fillStyle = MINT;
  c.globalAlpha = 0.2 + 0.2 * beat;
  fillBevel(c, core, dir);
  cells.forEach(([x, y], i) => {
    c.globalAlpha = 0.16 + 0.55 * Math.max(0, 1 - Math.abs(i - run) / 1.2);
    c.fillStyle = '#ffffff';
    c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    c.globalAlpha = 0.8 * (1 - flash) ** 2;
    c.fillStyle = MINT;
    c.fillRect(x * CELL, y * CELL, CELL, CELL);
  });
  c.globalAlpha = 1;
  outlineCells(c, cells, CELL, MINT, { width: 2 + beat });
}

// скос куба с этой стороны
function fillBevel(c: Canvas, core: Core, dir: Direction) {
  const [cx, cy] = centerOf(core),
    half = (core.size * CELL) / 2,
    inner = half - 24;
  c.save();
  c.translate(cx * CELL, cy * CELL);
  c.rotate((quarterOf(dir) * Math.PI) / 2);
  c.beginPath();
  c.moveTo(-half, -half);
  c.lineTo(half, -half);
  c.lineTo(inner, -inner);
  c.lineTo(-inner, -inner);
  c.fill();
  c.restore();
}

// Рот под глазом. Сыт: сомкнут, горят деления, по одному на фигуру, которую он не втянет.
// Голоден: рта нет, вокруг куба идут слабые волны внутрь. Проголодался: рот раскрылся
export function drawAppetite(c: Canvas, { motions }: Scene, { fed, core, phase, threat }: SingularityBattle) {
  const { light, hot } = STAGES[phase],
    { fedMoves } = SINGULARITY,
    hungry = progressOf(motions, 'hungry'),
    half = (core.size / 2) * CELL,
    [cx, cy] = centerOf(core),
    [x, y] = [cx * CELL, cy * CELL + half - 39];
  c.save();
  if (!fed && threat?.kind !== 'inhale') {
    const shift = hungry === null ? motions.time / 2800 : hungry,
      [from, alpha] = hungry === null ? [half + 2.6 * CELL, 0.2] : [half + 6 * CELL, 0.9];
    drawIntake(c, x, cy * CELL, { from, to: half, shift, count: 1, color: light, alpha });
  }
  if (fed) {
    const width = fedMoves * SLOT + 3;
    c.fillStyle = '#0a0610';
    c.fillRect(x - width / 2 - 6, y - 9, width + 12, 18);
    c.fillStyle = light;
    c.fillRect(x - width / 2, y - 6, width, 12);
    c.fillRect(x - width / 2 - 3, y - 3, width + 6, 6);
    for (let i = 0; i < fedMoves; i++) {
      c.fillStyle = i < fed ? hot : '#0a0610';
      c.fillRect(x - width / 2 + 3 + i * SLOT, y - 3, SLOT - 3, 6);
    }
  } else if (hungry !== null) {
    const open = 3 + Math.round(4 * pulse(hungry)) * 3;
    for (const [color, rim] of [
      [hot, 3],
      ['#000000', 0],
    ] as const) {
      c.fillStyle = color;
      c.fillRect(x - 21 - rim, y - open / 2 - rim, 42 + rim * 2, open + rim * 2);
      c.fillRect(x - 27 - rim, y - open / 4 - rim, 54 + rim * 2, open / 2 + rim * 2);
    }
    c.fillStyle = hot;
    for (const tooth of [-15, -3, 9]) c.fillRect(x + tooth, y - open / 2, 6, Math.min(6, open / 2));
  }
  c.restore();
}
const SLOT = 18; // деление рта

// клетка, в которую надо попасть, пока глазок открыт
export function drawTarget(c: Canvas, { motions }: Scene, { eye, phase }: SingularityBattle) {
  if (!eye) return;
  const [x, y] = eye.cell,
    [dx, dy] = vectorOf(eye.dir),
    beat = 0.5 + 0.5 * Math.sin(motions.time / 200),
    open = easeOut(progressOf(motions, 'peekOpen') ?? 1),
    near = 4 - (3 + 3 * beat + 26 * (1 - open)),
    far = CELL - near;
  c.save();
  // дорожка, по которой надо прилететь
  c.fillStyle = STAGES[phase].light;
  for (let i = 0; i < 5; i++) {
    c.globalAlpha = open * (i ? 0.16 * (1 - i / 5) : 0.25 + 0.25 * beat);
    c.fillRect((x - dx * i) * CELL + 3, (y - dy * i) * CELL + 3, CELL - 6, CELL - 6);
  }
  c.globalAlpha = open;
  c.translate(x * CELL, y * CELL);
  c.beginPath();
  for (const [px, py] of [
    [near, near],
    [far, near],
    [near, far],
    [far, far],
  ]) {
    c.moveTo(px + (px === near ? 9 : -9), py);
    c.lineTo(px, py);
    c.lineTo(px, py + (py === near ? 9 : -9));
  }
  for (const [width, color] of [
    [6, '#120c16'],
    [3, STAGES[phase].hot],
  ] as const) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  c.restore();
}

// ---------- предупреждения ----------
export function drawThreat(c: Canvas, scene: Scene, battle: SingularityBattle, calm: boolean) {
  const { threat, core, phase } = battle,
    { motions, tension } = scene,
    { time } = motions,
    { light } = STAGES[phase],
    opening = motions.list.find(m => m.id === 'gulpCharge')?.data as { dir: Direction } | undefined,
    mouth = opening?.dir ?? (threat?.kind === 'gulp' ? threat.dir : null);
  if (mouth) drawFunnel(c, core, mouth, phase, time, opening ? 1 : tension);
  const isInhaling = progressOf(motions, 'inhaleCharge') !== null;
  if (threat?.kind === 'inhale' || isInhaling) drawInflow(c, core, light, time, isInhaling ? 1 : tension);
  // без движения сам поворот не виден: направление показывают стрелки
  const spin = motions.list.find(m => m.id === 'spin' || m.id === 'spinCharge');
  if (calm && spin) drawTurnArrows(c, core, (spin.data as { quarter: Quarter }).quarter, 0, light, 1);
  if (threat?.kind === 'spin') drawTurnArrows(c, core, threat.quarter!, time, light, tension);
  if (threat?.kind === 'grow') {
    c.save();
    c.globalAlpha = 0.55 + 0.35 * Math.sin(time / 180);
    c.lineDashOffset = -time / 50;
    outlineCells(c, shellCells(grownCore(core, SINGULARITY.grownBy)), CELL, light, { dash: [6, 6] });
    c.globalAlpha *= 0.22;
    c.fillStyle = light;
    for (const [x, y] of shellCells(core)) c.fillRect(x * CELL, y * CELL, CELL, CELL);
    c.restore();
  }
  if (threat) drawCountdown(c, core, threat.left, phase, time);
}

// воздух тянет в пасть, обречённый слой обведён
function drawFunnel(c: Canvas, core: Core, dir: Direction, phase: number, time: number, strength: number) {
  const { light, hot } = STAGES[phase],
    [dx, dy] = vectorOf(dir),
    [x, y] = facePoint(core, dir),
    from: Point = [(x - dx * 4.4) * CELL, (y - dy * 4.4) * CELL],
    side = (core.size / 2) * CELL;
  drawDraught(c, from, [x * CELL, y * CELL], { time, count: 26, side, color: hot, alpha: 0.9 * strength });
  c.save();
  c.globalAlpha = 0.5 + 0.4 * Math.sin(time / 160);
  c.lineDashOffset = -time / 40;
  outlineCells(c, faceCells(core, dir), CELL, light, { dash: [8, 6], width: 3 });
  c.restore();
}

function drawInflow(c: Canvas, core: Core, color: string, time: number, strength: number) {
  const [cx, cy] = centerOf(core),
    half = core.size / 2;
  drawIntake(c, cx * CELL, cy * CELL, {
    from: 9.8 * CELL,
    to: half * CELL,
    shift: time / (strength < 1 ? 1500 : 700),
    count: strength < 1 ? 2 : 4,
    color,
    alpha: 0.35 * strength,
  });
  for (const dir of DIRECTIONS) {
    const [dx, dy] = vectorOf(dir);
    drawDraught(
      c,
      [(cx - dx * 9.8) * CELL, (cy - dy * 9.8) * CELL],
      [(cx - dx * half) * CELL, (cy - dy * half) * CELL],
      { time, count: Math.round(12 + 20 * strength), side: 8.5 * CELL, color, alpha: 0.9 * strength },
    );
  }
}

// сколько фигур осталось до удара: огоньки над глазом
function drawCountdown(c: Canvas, core: Core, left: number, phase: number, time: number) {
  const [cx, cy] = centerOf(core),
    { light, hot } = STAGES[phase],
    y = (cy - core.size / 2) * CELL + 38;
  for (let i = 0; i < left; i++) {
    const x = cx * CELL + (i - (left - 1) / 2) * 15;
    c.fillStyle = '#120c16';
    c.fillRect(x - 6, y - 6, 12, 12);
    c.fillStyle = i ? light : hot;
    c.globalAlpha = i ? 1 : 0.65 + 0.35 * Math.sin(time / 120);
    c.fillRect(x - 4, y - 4, 8, 8);
    c.globalAlpha = 1;
  }
}

// четыре дуги вокруг куба: куда поедет постройка
function drawTurnArrows(c: Canvas, core: Core, quarter: Quarter, time: number, color: string, near: number) {
  const [cx, cy] = centerOf(core),
    radius = (core.size / 2 + 2.6) * CELL;
  c.save();
  c.translate(cx * CELL, cy * CELL);
  c.scale(quarter, 1);
  c.rotate(0.12 * Math.sin(time / 260));
  c.globalAlpha = 0.35 + 0.6 * near;
  for (const [width, rim, paint] of [
    [11, 4, '#0c0812'],
    [6, 0, color],
  ] as const) {
    c.strokeStyle = paint;
    c.fillStyle = paint;
    c.lineWidth = width;
    for (let i = 0; i < DIRECTIONS.length; i++) {
      c.save();
      c.rotate(((i + 0.5) * Math.PI) / 2);
      c.beginPath();
      c.arc(0, 0, radius, -0.42, 0.32);
      c.stroke();
      c.rotate(0.32);
      c.beginPath();
      c.moveTo(radius - 15 - rim, -rim);
      c.lineTo(radius + 15 + rim, -rim);
      c.lineTo(radius, 22 + rim * 1.6);
      c.fill();
      c.restore();
    }
  }
  c.restore();
}
