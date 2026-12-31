/** Сингулярность: разовые эффекты поверх поля. Удары, всасывание, взрывы, концовки */
import { DISPLAY_FONT } from '../../../common/fonts';
import type { Point } from '../../../../domain/types';
import { vectorOf } from '../../../../domain/arena/direction';
import type { PlacedBlock } from '../../../../domain/arena/field';
import { type Flyer, flyerCells } from '../../../../domain/arena/flight';
import type { SingularityBattle } from '../../../../domain/mechanics/legends/singularity/singularity-state';
import { drawPosedBlock } from '../arena-painter';
import { drawGlow } from '../effects/glow';
import { drawDamage, drawFlash, drawShockwave } from '../effects/impact';
import { type Shard, drawShatter } from '../effects/shatter';
import { drawSparks } from '../effects/sparks';
import { drawDraught, drawIntake, drawSucked } from '../effects/suction';
import { easeIn, easeOut, portion, pulse } from '../motion';
import { CELL, MINT, STAGES } from './looks';
import { WON_FALL } from './pose';
import {
  CHOKE_COUGH,
  type Damage,
  type FaceBurst,
  GROW_PUSH,
  type Gulp,
  type Scene,
  WON_BLAST,
  type Wave,
  centerOf,
  facePoint,
} from './scene';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;
interface Stage {
  c: Canvas;
  battle: SingularityBattle;
  k: number;
  calm: boolean;
  center: Point; // куда падает блок: его середина придёт в середину куба
}
interface Choked extends Gulp {
  blocks: PlacedBlock[];
  shards: Shard[];
}

// Блоки грани вжимает в неё: стали плоскими, засветились и ушли внутрь
function pressInto({ c, k }: Stage, { faces }: FaceBurst) {
  const press = easeIn(portion(k, 0, 0.45));
  if (press >= 1) return;
  for (const { dir, blocks } of faces) {
    const [dx, dy] = vectorOf(dir),
      flat = 1 - press,
      into = 0.7 * press,
      width = CELL * (dx ? flat : 1),
      height = CELL * (dy ? flat : 1);
    for (const { x, y, look } of blocks) {
      drawPosedBlock(c, x, y, look, CELL, {
        dx: dx * into,
        dy: dy * into,
        scaleX: dx ? flat : 1,
        scaleY: dy ? flat : 1,
      });
      c.save();
      c.fillStyle = MINT;
      c.globalAlpha = 0.75 * press;
      const [mx, my] = [(x + 0.5 + dx * into) * CELL, (y + 0.5 + dy * into) * CELL];
      c.fillRect(mx - width / 2, my - height / 2, width, height);
      c.restore();
    }
  }
}

// Свет обегает контур клетка за клеткой, потом весь контур вспыхивает
function runAround({ c, k }: Stage, { cells }: { cells: Point[] }) {
  const lit = portion(k, 0, 0.72) * cells.length,
    beat = easeIn(portion(k, 0.72, 1));
  c.save();
  cells.forEach(([x, y], i) => {
    if (i > lit) return;
    const fresh = Math.max(0, 1 - (lit - i) / 5);
    c.fillStyle = fresh > 0 ? '#ffffff' : MINT;
    c.globalAlpha = Math.min(0.95, 0.4 + fresh * 0.55 + beat * 0.5);
    c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
  });
  c.restore();
}

function swallow({ c, k, battle, calm }: Stage, { dir, eaten }: Gulp) {
  const [x, y] = facePoint(battle.core, dir, 0.7);
  drawSucked(c, eaten, [x - 0.5, y - 0.5], portion(k, 0, 0.7), CELL, {
    calm,
    stagger: 0.35,
    turns: 0.12,
    stretch: 2,
  });
}

// Полная грань застряла в пасти, дёргается, а потом вылетает обратно
function chokeOn({ c, k, battle }: Stage, { dir, blocks, shards }: Choked) {
  const mouth = facePoint(battle.core, dir);
  if (k >= CHOKE_COUGH) {
    drawShatter(c, shards, mouth, portion(k, CHOKE_COUGH, 1), CELL);
    return;
  }
  const stuck = portion(k, 0, CHOKE_COUGH),
    [dx, dy] = vectorOf(dir),
    into = 0.42 * easeOut(stuck) + 0.07 * Math.sin(stuck * 44);
  for (const { x, y, look } of blocks)
    drawPosedBlock(c, x, y, look, CELL, {
      // к пасти сжаты и с боков
      dx: dx ? dx * into : (mouth[0] - 0.5 - x) * 0.14 * stuck,
      dy: dy ? dy * into : (mouth[1] - 0.5 - y) * 0.14 * stuck,
      scaleX: dx ? 1.12 : 0.88,
      scaleY: dy ? 1.12 : 0.88,
    });
}

// Пролетела мимо: повисла, задрожала и сорвалась обратно в глаз
function swallowMiss({ c, k, battle, center, calm }: Stage, { blocks }: { blocks: PlacedBlock[] }) {
  const hang = portion(k, 0, 0.25),
    fall = portion(k, 0.25, 1),
    [{ x: x0, y: y0 }] = blocks;
  if (!calm)
    drawDraught(c, [(x0 + 1) * CELL, (y0 + 1) * CELL], [(center[0] + 0.5) * CELL, (center[1] + 0.5) * CELL], {
      time: k * 1500,
      count: 18,
      side: 2.2 * CELL,
      color: STAGES[battle.phase].hot,
      alpha: pulse(k),
    });
  if (fall > 0) {
    drawSucked(c, blocks, center, fall, CELL, { calm, stagger: 0.18, turns: 0.16, stretch: 2.8 });
    return;
  }
  blocks.forEach(({ x, y, look }, i) =>
    drawPosedBlock(c, x, y, look, CELL, {
      dx: Math.sin(hang * 30 + i) * 0.06,
      dy: Math.cos(hang * 26 + i) * 0.06,
    }),
  );
}

// след сброшенной фигуры
function trail({ c, k }: Stage, { from, to }: { from: Flyer; to: Flyer }) {
  const [dx, dy] = vectorOf(to.dir),
    far = Math.abs(to.x - from.x) + Math.abs(to.y - from.y),
    thin = CELL * (0.12 + 0.3 * k),
    [padX, padY] = [dx ? 0 : thin, dy ? 0 : thin];
  c.save();
  c.fillStyle = to.look;
  for (const [x, y] of flyerCells(to))
    for (let i = 1; i <= far; i++) {
      c.globalAlpha = 0.34 * (1 - k) ** 2 * (1 - i / (far + 1));
      c.fillRect((x - dx * i) * CELL + padX, (y - dy * i) * CELL + padY, CELL - 2 * padX, CELL - 2 * padY);
    }
  c.restore();
}

// Снесло на клетку: призрак на прежнем месте
function driftGhost({ c, k }: Stage, { from }: { from: Flyer }) {
  c.save();
  c.fillStyle = from.look;
  c.globalAlpha = 0.45 * (1 - k);
  for (const [x, y] of flyerCells(from)) c.fillRect(x * CELL + 3, y * CELL + 3, CELL - 6, CELL - 6);
  c.restore();
}

// Поворот входа: фигура тает у старого края
function fadeAway({ c, k }: Stage, { from }: { from: Flyer }) {
  const left = 1 - portion(k, 0, 0.4);
  if (left <= 0) return;
  for (const [x, y] of flyerCells(from))
    drawPosedBlock(c, x, y, from.look, CELL, { scaleX: left, scaleY: left, alpha: left });
}

function finish({ c, k, battle, center }: Stage) {
  const [x, y] = [(center[0] + 0.5) * CELL, (center[1] + 0.5) * CELL],
    { width, height } = battle.field,
    point = portion(k, WON_FALL - 0.02, WON_BLAST),
    blast = portion(k, WON_BLAST, 1);
  if (point > 0 && point < 1) {
    // всё, что осталось от мира
    drawGlow(c, x, y, 26 + 30 * easeIn(point), '#ffffff', 0.5 + 0.5 * point);
    c.fillStyle = '#ffffff';
    c.fillRect(x - 3, y - 3, 6, 6);
  }
  if (blast <= 0) return;
  drawFlash(c, width * CELL, height * CELL, Math.min(1, blast * 1.6), '#fff6e4');
  drawShockwave(c, x, y, 460, blast, '#ffffff');
  drawShockwave(c, x, y, 330, Math.min(1, blast * 1.3), '#8fd8ff');
  drawGlow(c, x, y, 300 * easeOut(blast), '#ffa94a', 0.6 * (1 - blast));
}

// вспышка кромки поля в миг взрыва оболочки
function flashRim({ c, k, battle }: Stage) {
  const { width, height } = battle.field;
  c.save();
  c.strokeStyle = MINT;
  c.globalAlpha = pulse(portion(k, 0.05, 0.6));
  c.lineWidth = 4;
  c.strokeRect(0, 0, width * CELL, height * CELL);
  c.restore();
}

const SHOWS: Record<string, (stage: Stage, data: never) => void> = {
  slam: trail,
  drift: driftGhost,
  entryTurn: fadeAway,
  face: pressInto,
  shellClosed: runAround,
  gulp: swallow,
  // последняя волна «Вдоха» бьёт в куб вместе с блоками
  inhale({ c, k, battle, center }) {
    const [x, y] = [(center[0] + 0.5) * CELL, (center[1] + 0.5) * CELL],
      wave = portion(k, 0, 0.62);
    if (wave >= 1) return;
    const { light, hot } = STAGES[battle.phase],
      to = (battle.core.size / 2) * CELL;
    drawIntake(c, x, y, { from: 9.8 * CELL, to, shift: wave, count: 1, color: hot, alpha: 0.9, width: 5 });
    drawIntake(c, x, y, {
      from: 11 * CELL,
      to,
      shift: wave * 0.92,
      count: 1,
      color: light,
      alpha: 0.7,
      width: 9,
    });
  },
  choke: chokeOn,
  miss: swallowMiss,
  won: finish,
  shellBurst(stage, { shards }: { shards: Shard[] }) {
    const [x, y] = stage.center;
    drawShatter(stage.c, shards, [x + 0.5, y + 0.5], stage.k, CELL);
    flashRim(stage);
  },
  grow: ({ c, k, center, calm }, { absorbed }: { absorbed: PlacedBlock[] }) =>
    drawSucked(c, absorbed, center, portion(k, 0.08, GROW_PUSH), CELL, { calm, turns: 0.55, stretch: 1.8 }),
  rescued: ({ c, k, center, calm }, { blocks }: { blocks: PlacedBlock[] }) =>
    drawSucked(c, blocks, center, k, CELL, { calm, turns: 0.5 }),
  wave: ({ c, k }, { x, y, radius, color }: Wave) => drawShockwave(c, x, y, radius, k, color),
};

export function drawShows(c: Canvas, { motions, sparks }: Scene, battle: SingularityBattle, calm: boolean) {
  const [x, y] = centerOf(battle.core),
    center: Point = [x - 0.5, y - 0.5];
  // отрицательное время: ещё не началась
  for (const { id, t, ms, data } of motions.list)
    if (t >= 0) SHOWS[id]?.({ c, battle, k: t / ms, calm, center }, data as never);
  drawSparks(c, sparks);
}

// цифры последними: их ничто не закрывает
export function drawNumbers(c: Canvas, { motions }: Scene, { phase }: SingularityBattle) {
  for (const { id, t, ms, data } of motions.list) {
    if (id !== 'damage' || t < 0) continue;
    const { x, y, points, isHeal } = data as Damage,
      k = t / ms;
    if (!isHeal) {
      drawDamage(c, x * CELL, y * CELL, points, k, '#ffffff');
      continue;
    }
    // лечение: босс забрал своё, поэтому цветом стадии
    const top = y * CELL - 58 - 30 * easeOut(k);
    c.save();
    c.globalAlpha = Math.min(1, (1 - k) * 3);
    c.font = `19px ${DISPLAY_FONT}`;
    c.textAlign = 'center';
    c.lineWidth = 5;
    c.strokeStyle = '#120c16';
    c.fillStyle = STAGES[phase].hot;
    c.strokeText(`+${points}`, x * CELL, top);
    c.fillText(`+${points}`, x * CELL, top);
    c.restore();
  }
}
