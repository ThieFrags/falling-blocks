/** Пожиратель фигур: кадр целиком */
import type { Point } from '../../../../domain/types';
import { EATER } from '../../../../domain/config/modes/legend-eater';
import { fullLines } from '../../../../domain/arena/lines';
import { type PlacedBlock } from '../../../../domain/arena/field';
import { type EaterBattle } from '../../../../domain/mechanics/legends/eater/eater-state';
import { COLORS, SHAPES } from '../../../../domain/config/shared/piece-shapes';
import { matrixCells } from '../../../../domain/arena/legend';
import { el, reducedMotion } from '../../../common/dom';
import { DISPLAY_FONT } from '../../../common/fonts';
import { drawBlock } from '../../field/block';
import { drawBlocks, drawFlyer, drawPosedBlock, drawWell, type PoseOf } from '../arena-painter';
import { drawDamage, drawFlash, drawShockwave, shakeOffset } from '../effects/impact';
import { drawSparks } from '../effects/sparks';
import type { LegendView } from '../legend-view';
import { easeIn, easeInOut, easeOut, mix, motionsOf, portion, progressOf, pulse } from '../motion';
import { type EaterPlace, actEater } from './eater-acting';
import { drawShards } from '../effects/block-shards';
import {
  drawBubble,
  drawJumpSpot,
  drawMouth,
  drawTrapMarks,
  drawVerdict,
  drawVerdictWord,
  drawWarnings,
} from './eater-signs';
import { paintLastEater } from './eater-last-sprite';
import { type EaterPose, SPRITE_SIZE, paintEater } from './eater-sprite';
import {
  type Blocks,
  CELL,
  type Damage,
  EATER_MOVES,
  type EaterStage,
  FUR_COLORS,
  SPLIT_BURST,
  UNRAVEL_BURST,
  gnawShare,
  createStage,
  playEater,
  reactEater,
  sway,
  tickEater,
} from './eater-stage';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const WELL = { width: EATER.field.width * CELL, height: EATER.field.height * CELL };
const SIDE = 86; // место для пузыря
const TOP = 24; // стрелки над столбцами
const TABLE = 14; // стол, на котором стоит стакан
const SIZE = { width: WELL.width + 2 * SIDE, height: WELL.height + TOP + TABLE };
const ACCENT = '#e58ab4';
const PIXEL = 2; // пиксель спрайта в точках холста
const FEET = 65; // строка ступней в спрайте

export const eaterView: LegendView<EaterBattle> = {
  size: SIZE,
  board: { x: SIDE, y: TOP, cell: CELL },
  accent: ACCENT,
  moves: EATER_MOVES,
  createScene() {
    const stage = createStage(),
      sprite = el('canvas');
    sprite.width = sprite.height = SPRITE_SIZE;
    return {
      motions: stage.motions,
      react: (battle, event) => reactEater(stage, battle, event),
      play: (battle, id) => playEater(stage, battle, id),
      tick: (battle, dt) => tickEater(stage, battle, dt),
      draw: (c, battle) => drawScene(c, stage, battle, sprite),
    };
  },
};

function drawScene(c: Canvas, stage: EaterStage, battle: EaterBattle, sprite: HTMLCanvasElement) {
  const { motions } = stage,
    { time } = motions,
    acting = actEater(stage, battle),
    isRunning = (ids: string[]) => motions.list.some(({ id }) => ids.includes(id)),
    isQuiet = battle.status === 'play' && !isRunning(['win', 'split', 'lose', 'transform', 'unravel']),
    isMouthReady = isQuiet && !isRunning(['jump', 'trap', 'bite', 'spit', 'swallow', 'gnaw']);
  drawTable(c);
  c.save();
  c.translate(SIDE, TOP);
  const jolt = progressOf(motions, 'choke');
  if (jolt !== null) c.translate(...shakeOffset(jolt, 4));
  drawWell(c, battle.field, CELL, '#160d1c');
  if (isQuiet) {
    drawJumpSpot(c, battle, time);
    drawWarnings(c, battle, time);
    if (isMouthReady) drawMouth(c, battle, time);
  }
  drawField(c, stage, battle, acting.place);
  if (battle.flyer && progressOf(motions, 'swallow') === null && isQuiet) {
    drawVerdict(c, battle);
    drawFlyer(c, battle.flyer, CELL);
  }
  if (isQuiet && !isRunning(['jump', 'trap'])) drawTrapMarks(c, battle, time);
  drawFrame(c, acting.place, sprite, acting.pose);
  drawEffects(c, stage, battle, acting.place);
  drawSparks(c, stage.sparks);
  if (battle.status === 'won' && !isRunning(['win', 'split'])) drawLeftBib(c, battle);
  for (const { t, ms, data } of motionsOf<Damage>(motions, 'damage'))
    drawDamage(c, (data.at[0] + 0.5) * CELL, data.at[1] * CELL - 18, data.points, t / ms, '#ffe08a');
  if (isMouthReady) drawVerdictWord(c, battle, time);
  if (isQuiet) drawBubble(c, battle, time);
  c.restore();
}

// ---------- стакан ----------
function drawTable(c: Canvas) {
  // клетчатая скатерть под стаканом
  const top = SIZE.height - TABLE;
  for (let x = 0; x < SIZE.width / 12; x++)
    for (let y = 0; y < 2; y++) {
      c.fillStyle = (x + y) % 2 ? '#c8374f' : '#f7e9dc';
      c.fillRect(x * 12, top + y * 7, 12, 7);
    }
  // стенки
  c.fillStyle = '#5c4468';
  c.fillRect(SIDE - 5, TOP - 6, 5, WELL.height + 6);
  c.fillRect(SIDE + WELL.width, TOP - 6, 5, WELL.height + 6);
  c.fillStyle = '#a58ab3';
  c.fillRect(SIDE - 5, TOP - 6, 2, WELL.height + 6);
  c.fillRect(SIDE + WELL.width, TOP - 6, 2, WELL.height + 6);
}

function drawField(c: Canvas, stage: EaterStage, battle: EaterBattle, place: EaterPlace) {
  const { motions } = stage,
    lose = progressOf(motions, 'lose'),
    demos = ['bite', 'freed', 'gnaw']
      .flatMap(id => motionsOf<Blocks>(motions, id))
      .filter(motion => motion.data.isDemo);
  if (battle.status === 'lost' && lose === null) return;
  const hidden = new Set(demos.flatMap(({ data }) => data.blocks.map(({ x, y }) => `${x},${y}`)));
  const mouth = mouthPoint(place);
  const poseOf: PoseOf = (x, y) => {
    if (hidden.has(`${x},${y}`)) return { alpha: 0 };
    return lose === null ? null : suckedPose(x, y, mouth, lose);
  };
  drawBlocks(c, battle.field, CELL, hidden.size || lose !== null ? poseOf : undefined);
  const land = progressOf(motions, 'land');
  if (land !== null) {
    c.fillStyle = `rgba(255,255,255,${0.4 * (1 - land)})`;
    for (const [x, y] of motionsOf<Point[]>(motions, 'land')[0].data)
      c.fillRect(x * CELL, y * CELL, CELL, CELL);
  }
  // собранные ряды вспыхивают перед очисткой
  if (battle.stage === 'resolve' && battle.steps.length && progressOf(motions, 'swallow') === null) {
    c.fillStyle = `rgba(255,246,214,${0.45 + 0.35 * sway(motions.time / 28)})`;
    for (const y of fullLines(battle.field)) c.fillRect(0, y * CELL, WELL.width, CELL);
  }
}

// пасть, смотрящая вверх, в точках поля
const mouthPoint = ({ x, y, scaleY }: EaterPlace): Point => [x, y - 78 * scaleY];

// ближние блоки улетают первыми, по пути вращаются и сжимаются
function suckedPose(x: number, y: number, [mx, my]: Point, k: number) {
  const [dx, dy] = [mx / CELL - x - 0.5, my / CELL - y - 0.5],
    far = Math.hypot(dx, dy),
    pull = easeIn(portion(k, 0.05 + far * 0.026, 0.3 + far * 0.026));
  return {
    dx: dx * pull,
    dy: dy * pull,
    scaleX: 1 - pull * 0.75,
    scaleY: 1 - pull * 0.75,
    turn: pull * 3,
    alpha: pull >= 1 ? 0 : 1,
  };
}

// ---------- тело ----------
function drawFrame(c: Canvas, place: EaterPlace, sprite: HTMLCanvasElement, pose: EaterPose) {
  if (place.alpha <= 0) return;
  // рисуем мелко и растягиваем: между пикселями не видно щелей, а наклон и сжатие ничего не стоят
  const small = sprite.getContext('2d')!;
  small.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  (pose.isLast ? paintLastEater : paintEater)(small, pose);
  c.save();
  c.globalAlpha = place.alpha;
  c.imageSmoothingEnabled = false;
  c.translate(place.x, place.y);
  c.rotate(place.turn);
  c.scale(place.scaleX * PIXEL, place.scaleY * PIXEL);
  c.drawImage(sprite, -SPRITE_SIZE / 2, -FEET);
  c.restore();
}

// лопнул: на полу осталась салфетка и рожки
function drawLeftBib(c: Canvas, { body }: EaterBattle) {
  const x = (body.x + 1.5) * CELL,
    y = (body.y + body.height) * CELL;
  c.fillStyle = '#120c16';
  c.fillRect(x - 24, y - 12, 48, 12);
  c.fillStyle = '#fbf4ea';
  c.fillRect(x - 22, y - 10, 44, 8);
  c.fillStyle = '#e4475c';
  for (let i = -20; i < 20; i += 8) c.fillRect(x + i, y - 10 + ((i / 4) % 4 ? 4 : 0), 4, 4);
  c.fillStyle = '#f2c14e';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + s * 30, y);
    c.lineTo(x + s * 42, y);
    c.lineTo(x + s * 46, y - 16);
    c.fill();
  }
}

// ---------- эффекты ----------
function drawEffects(c: Canvas, stage: EaterStage, battle: EaterBattle, place: EaterPlace) {
  const { motions } = stage,
    middle: Point = [(battle.body.x + 1.5) * CELL, (battle.body.y + 1.5) * CELL];
  const run = <D>(id: string, show: (k: number, data: D) => void) => {
    for (const { t, ms, data } of motionsOf<D>(motions, id)) show(t / ms, data);
  };
  run<Blocks>('swallow', (k, { blocks }) =>
    drawSucked(c, blocks, jawPoint(battle, middle), portion(k, 0, 0.29)),
  );
  run<Blocks>('bite', (k, { blocks }) => {
    blocks.forEach((block, i) => drawSucked(c, [block], middle, portion(k, 0.4 + i * 0.13, 0.62 + i * 0.13)));
  });
  run<PlacedBlock[][]>('spit', (k, parts) => drawThrown(c, parts, mouthPoint(place), portion(k, 0.3, 1)));
  run<PlacedBlock[][]>('burp', (k, parts) => {
    drawThrown(c, parts, mouthPoint(place), portion(k, 0.34, 1));
    drawStink(c, mouthPoint(place), portion(k, 0.32, 1));
  });
  run<Blocks>('freed', (k, { blocks }) => drawShards(c, blocks, CELL, middle, k));
  run('open', k => {
    if (k > 0.25) drawShockwave(c, ...jawPoint(battle, middle), 62, portion(k, 0.25, 0.8), '#ff8fb0');
  });
  run('lick', k => drawSniff(c, place, k));
  run('rumble', k => drawRumble(c, place, k));
  run<Point[]>('trap', (k, cells) => drawSnare(c, cells, middle, k));
  run<string>('choke', (k, source) => {
    if (source !== 'rows')
      drawShockwave(c, ...middle, source === 'trap' ? 150 : 95, k, source === 'trap' ? '#ffd166' : '#ff9ab8');
  });
  run<Point[]>('shed', (k, cells) => drawShed(c, cells, middle, k, FUR_COLORS[battle.phase]));
  run<Blocks>('row', (k, { blocks }) => {
    c.fillStyle = `rgba(255,250,230,${0.8 * (1 - k)})`;
    for (const y of new Set(blocks.map(block => block.y))) {
      const high = CELL * (1 - easeOut(k));
      c.fillRect(0, (y + 0.5) * CELL - high / 2, WELL.width, high);
    }
  });
  run('transform', k => {
    if (k > 0.45) drawShockwave(c, ...middle, 170, portion(k, 0.45, 0.9), '#b3cd64');
    drawFlash(c, WELL.width, WELL.height, portion(k, 0.45, 0.75) || 1, '#b3cd64');
  });
  run<Blocks>('gnaw', (k, { blocks }) =>
    blocks.forEach((block, i) => {
      const start = gnawShare(i, blocks.length);
      drawSucked(c, [block], mouthPoint(place), portion(k, start, start + 0.22));
    }),
  );
  run('beg', k => drawSniff(c, place, k * 0.38));
  run<Damage>('healed', (k, { points, at }) =>
    drawHealed(c, (at[0] + 0.5) * CELL, at[1] * CELL - 12, points, k),
  );
  run('unravel', k => {
    drawRays(c, middle, portion(k, 0.12, UNRAVEL_BURST), 1 - portion(k, UNRAVEL_BURST, 0.7), motions.time);
    if (k <= UNRAVEL_BURST) return;
    drawFlash(c, WELL.width, WELL.height, portion(k, UNRAVEL_BURST, 0.75), '#ffd9a0');
    drawShockwave(c, ...middle, 210, portion(k, UNRAVEL_BURST, 0.95), '#ff4668');
  });
  run('split', k => {
    drawRays(c, middle, portion(k, 0.1, SPLIT_BURST), 1 - portion(k, SPLIT_BURST, 0.7), motions.time);
    if (k <= SPLIT_BURST) return;
    drawFlash(c, WELL.width, WELL.height, portion(k, SPLIT_BURST, 0.7), '#ffffff');
    drawShockwave(c, ...middle, 260, portion(k, SPLIT_BURST, 0.95), '#ffe49a');
    drawFountain(c, middle, portion(k, SPLIT_BURST, 1));
  });
  run('win', k => {
    if (k < 0.55) return;
    drawFlash(c, WELL.width, WELL.height, portion(k, 0.55, 0.8), '#ffffff');
    drawShockwave(c, ...middle, 240, portion(k, 0.55, 1), '#ffe08a');
    drawShockwave(c, ...middle, 150, portion(k, 0.6, 1), FUR_COLORS[0][1]);
  });
}

// лучи из разошедшихся швов: по одному на каждый рывок
function drawRays(c: Canvas, [x, y]: Point, k: number, alpha: number, time: number) {
  if (k <= 0 || alpha <= 0) return;
  c.save();
  c.translate(x, y);
  for (let i = 0; i < 6; i++) {
    const own = portion(k, i * 0.14, i * 0.14 + 0.2);
    if (own <= 0) continue;
    const angle = i * 2.4 + 0.5 + sway(time / 300 + i) * 0.05,
      long = 46 + 70 * easeOut(own) * (0.7 + (i % 3) * 0.2);
    c.globalAlpha = alpha * 0.5;
    c.fillStyle = i % 2 ? '#ffe49a' : '#ffb03a';
    c.beginPath();
    c.moveTo(Math.cos(angle) * 14, Math.sin(angle) * 14);
    c.lineTo(Math.cos(angle - 0.09) * long, Math.sin(angle - 0.09) * long);
    c.lineTo(Math.cos(angle + 0.09) * long, Math.sin(angle + 0.09) * long);
    c.fill();
  }
  c.restore();
}

// всё, что он съел за бой, разлетается целыми фигурами
function drawFountain(c: Canvas, [x, y]: Point, k: number) {
  const size = 16;
  c.save();
  c.globalAlpha = 1 - portion(k, 0.75, 1);
  SHAPES.forEach((shape, t) => {
    const side = (t - (SHAPES.length - 1) / 2) / 3,
      dx = side * 190 * easeOut(k),
      dy = -Math.sin(Math.min(1, k * 1.1) * Math.PI) * (190 - Math.abs(side) * 60) + 60 * easeIn(k);
    c.save();
    c.translate(x + dx, y + dy);
    if (!reducedMotion()) c.rotate(side * k * 7);
    for (const [i, j] of matrixCells(shape)) drawBlock(c, i - 1.5, j - 1, COLORS[t], size);
    c.restore();
  });
  c.restore();
}

function drawHealed(c: Canvas, x: number, y: number, points: number, k: number) {
  c.save();
  c.globalAlpha = Math.min(1, (1 - k) * 3);
  c.font = `16px ${DISPLAY_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 5;
  c.strokeStyle = '#120c16';
  c.fillStyle = '#8dff9a';
  const top = y - 34 * easeOut(k);
  c.strokeText(`+${points}`, x, top);
  c.fillText(`+${points}`, x, top);
  c.restore();
}

// середина раскрытой пасти с той стороны, куда она смотрит
function jawPoint({ side }: EaterBattle, [x, y]: Point): Point {
  if (side === 'up') return [x, y - 26];
  if (side === 'down') return [x, y + 26];
  return [x + (side === 'left' ? -26 : 26), y + 4];
}

function drawSucked(c: Canvas, blocks: PlacedBlock[], [mx, my]: Point, k: number) {
  if (k >= 1) return;
  const pull = easeIn(k);
  for (const { x, y, look } of blocks)
    drawPosedBlock(c, x, y, look, CELL, {
      dx: (mx / CELL - x - 0.5) * pull,
      dy: (my / CELL - y - 0.5) * pull,
      scaleX: 1 - pull * 0.6,
      scaleY: 1 - pull * 0.6,
      turn: pull * 0.9,
    });
}

// из пасти вверх, над стаканом в сторону своего столбца, потом вниз
function drawThrown(c: Canvas, parts: PlacedBlock[][], [mx, my]: Point, k: number) {
  if (k <= 0) return;
  parts.forEach((part, i) => {
    const own = portion(k, i * 0.05, 0.85 + i * 0.05),
      up = portion(own, 0, 0.45),
      down = easeIn(portion(own, 0.45, 1)),
      [first] = part;
    const startX = mx / CELL - 0.5 - first.x,
      startY = my / CELL - 0.5 - first.y,
      topY = -0.6 - first.y,
      grow = mix(0.45, 1, easeOut(portion(own, 0, 0.3)));
    for (const { x, y, look } of part)
      drawPosedBlock(c, x, y, look, CELL, {
        dx: startX * (1 - easeInOut(up)),
        dy: up < 1 ? mix(startY, topY, easeOut(up)) : topY * (1 - down),
        scaleX: grow,
        scaleY: grow * (1 + pulse(down) * 0.12),
        turn: (1 - easeOut(up)) * 2,
      });
  });
}

function drawStink(c: Canvas, [x, y]: Point, k: number) {
  if (k <= 0 || k >= 1) return;
  c.save();
  for (let i = 0; i < 7; i++) {
    const own = portion(k, i * 0.05, 0.6 + i * 0.06),
      size = Math.round((10 + i * 3) * easeOut(own));
    c.globalAlpha = 0.55 * (1 - own);
    c.fillStyle = i % 2 ? '#c7ef6a' : '#8fb83a';
    c.fillRect(
      Math.round(x + Math.sin(i * 2.3) * 34 * own - size / 2),
      Math.round(y - own * (30 + i * 9) - size / 2),
      size,
      size,
    );
  }
  c.restore();
}

// нюхает: воздух втягивается в нос
function drawSniff(c: Canvas, { x, y }: EaterPlace, k: number) {
  if (k > 0.38) return;
  const own = k < 0.19 ? k / 0.19 : (k - 0.19) / 0.19;
  c.save();
  c.strokeStyle = '#dff3ff';
  c.lineWidth = 2;
  c.globalAlpha = pulse(own) * 0.9;
  for (const [dx, dy] of [
    [-34, -96],
    [0, -108],
    [34, -96],
  ]) {
    const near = 1 - easeIn(own) * 0.5;
    c.beginPath();
    for (let i = 0; i <= 8; i++)
      c.lineTo(x + dx * near + Math.sin(i + own * 6) * 4, y + dy * near - 12 + i * 3);
    c.stroke();
  }
  c.restore();
}

// живот урчит: ломаные волны по бокам
function drawRumble(c: Canvas, { x, y }: EaterPlace, k: number) {
  c.save();
  c.strokeStyle = '#d9f27a';
  c.lineWidth = 3;
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++) {
      const own = (k * 3 + i * 0.5) % 1;
      c.globalAlpha = pulse(own) * 0.9;
      c.beginPath();
      for (let j = 0; j <= 4; j++) c.lineTo(x + s * (52 + own * 18 + (j % 2) * 6), y - 50 + j * 9);
      c.stroke();
    }
  c.restore();
}

// капкан захлопывается со всех четырёх сторон и лопается, когда он вырвался
function drawSnare(c: Canvas, cells: Point[], [mx, my]: Point, k: number) {
  const grip = easeOut(portion(k, 0, 0.16)),
    free = portion(k, 0.82, 1);
  c.save();
  c.globalAlpha = 1 - free;
  for (const [x, y] of cells) {
    const far = mix(1.5, 1, grip) + free * 0.8,
      px = mx + ((x + 0.5) * CELL - mx) * far,
      py = my + ((y + 0.5) * CELL - my) * far,
      isSide = Math.abs(px - mx) > Math.abs(py - my),
      s = isSide ? Math.sign(mx - px) : Math.sign(my - py);
    c.fillStyle = '#120c16';
    if (isSide) c.fillRect(px - 7, py - 34, 14, 68);
    else c.fillRect(px - 34, py - 7, 68, 14);
    c.fillStyle = '#ffd166';
    if (isSide) c.fillRect(px - 5, py - 32, 10, 64);
    else c.fillRect(px - 32, py - 5, 64, 10);
    c.fillStyle = '#fff3d6';
    for (let i = -24; i <= 24; i += 16) {
      c.beginPath();
      if (isSide) {
        c.moveTo(px + s * 5, py + i - 6);
        c.lineTo(px + s * 14, py + i);
        c.lineTo(px + s * 5, py + i + 6);
      } else {
        c.moveTo(px + i - 6, py + s * 5);
        c.lineTo(px + i, py + s * 14);
        c.lineTo(px + i + 6, py + s * 5);
      }
      c.fill();
    }
  }
  c.restore();
}

// отвалившиеся наросты отлетают и падают
function drawShed(c: Canvas, cells: Point[], [mx]: Point, k: number, [color, light]: string[]) {
  c.save();
  c.globalAlpha = 1 - portion(k, 0.7, 1);
  for (const [x, y] of cells) {
    const px = (x + 0.5) * CELL,
      s = Math.sign(px - mx) || 1;
    c.save();
    c.translate(px + s * 46 * k, (y + 0.5) * CELL - pulse(portion(k, 0, 0.6)) * 34 + easeIn(k) * 90);
    c.rotate(s * k * 5);
    c.fillStyle = '#120c16';
    c.fillRect(-12, -12, 24, 24);
    c.fillStyle = color;
    c.fillRect(-10, -10, 20, 20);
    c.fillStyle = light;
    c.fillRect(-8, -8, 8, 4);
    c.fillStyle = '#fff8e2';
    c.fillRect(-4, -4, 8, 8);
    c.fillStyle = '#120c16';
    c.fillRect(-1, -1, 4, 2);
    c.restore();
  }
  c.restore();
}
