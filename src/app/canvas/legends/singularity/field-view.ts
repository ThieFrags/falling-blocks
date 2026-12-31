/** Сингулярность: поле под боссом, блоки, летящая фигура */
import type { Point } from '../../../../domain/types';
import { vectorOf } from '../../../../domain/arena/direction';
import { type MovedBlock, blockAt, blocksWhere, cellAt, cellIndex } from '../../../../domain/arena/field';
import { type Flyer, flyerCells, landingOf } from '../../../../domain/arena/flight';
import type { SingularityBattle } from '../../../../domain/mechanics/legends/singularity/singularity-state';
import { type BlockPose, drawFlyer, drawPosedBlock, outlineCells } from '../arena-painter';
import { drawGlow } from '../effects/glow';
import { drawBentGrid } from '../effects/lens';
import { drawSucked, leanPose, slidePose, stretchPose } from '../effects/suction';
import { drawSwirl } from '../effects/swirl';
import { easeIn, easeOut, portion, progressOf, pulse } from '../motion';
import { drawBody } from './body';
import { CELL, PIXEL, STAGES } from './looks';
import { LOST_FALL, type Shot, WON_FALL } from './pose';
import { type FaceBurst, type Gulp, type Scene, buildTurn, centerOf, flyerCenter } from './scene';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const toPoints = ([x, y]: Point): Point => [x * CELL, y * CELL];

export function drawGround(c: Canvas, scene: Scene, battle: SingularityBattle, shot: Shot, calm: boolean) {
  const { width, height } = battle.field,
    look = STAGES[battle.phase],
    [x, y] = centerOf(battle.core),
    [cx, cy] = toPoints([x, y]),
    breath = calm ? 0 : Math.sin(scene.breath);
  c.fillStyle = look.well;
  c.fillRect(0, 0, width * CELL, height * CELL);
  if (!shot.isGone) {
    const radius = look.glow * CELL * (0.95 + 0.05 * breath) * (0.9 + shot.glow * 0.1);
    drawGlow(c, cx, cy, radius, look.halo, 0.34 * shot.glow);
  }
  // сетка дышит вместе с кубом: проседает на вдохе. Без куба остаётся только отдача от взрыва
  const pull = (shot.isGone ? 0 : look.pull * (1 + 0.14 * breath)) + (calm ? 0 : shot.pull),
    twist = shot.isGone ? 0 : look.twist * (1 + shot.pull * 0.4);
  drawBentGrid(c, { width, height, cell: CELL }, [{ x, y, reach: 10, pull: pull * 1.8, twist }], look.grid);
  if (shot.isGone) return;
  drawSwirl(c, scene.dust, {
    x: cx,
    y: cy,
    angle: scene.angle * 0.25,
    fall: scene.fall * 6,
    alpha: 0.3 + 0.05 * battle.phase + scene.tension * 0.1,
    grid: PIXEL,
    color: look.light,
    tail: Math.min(3, battle.phase + (battle.threat?.kind === 'inhale' ? 1 : 0)),
  });
}

export function drawBoss(c: Canvas, scene: Scene, battle: SingularityBattle, shot: Shot) {
  if (shot.isGone || shot.scale <= 0) return;
  const { phase, core } = battle,
    [cx, cy] = toPoints(centerOf(core)),
    layer = scene.body,
    middle = layer.canvas.width / 2,
    at = { x: middle, y: middle };
  drawBody(layer, shot.body, own => {
    if (phase === 1) drawSwirl(own, scene.chips, { ...at, angle: scene.angle, alpha: 0.95 });
    if (phase === 2)
      drawSwirl(own, scene.embers, { ...at, angle: scene.angle * 1.4, fall: scene.fall * 9, alpha: 0.9 });
  });
  c.save();
  c.translate(cx + shot.offset[0], cy + shot.offset[1]);
  c.rotate(shot.turn);
  c.scale(shot.scale * PIXEL, shot.scale * PIXEL);
  c.imageSmoothingEnabled = false;
  c.drawImage(layer.canvas, -middle, -middle);
  c.restore();
}

// ---------- блоки ----------
// клетки, которые сейчас рисует анимация, и их поза
function movingBlocks({ motions }: Scene, { field, core }: SingularityBattle) {
  const poses = new Map<number, BlockPose>(),
    center = centerOf(core);
  const put = (x: number, y: number, pose: BlockPose) => {
    if (blockAt(field, x, y)) poses.set(cellIndex(field, x, y), pose);
  };
  const slide = (moves: MovedBlock[], k: number) => {
    for (const move of moves) put(move.x, move.y, slidePose(move, k));
  };
  for (const { id, t, ms, data } of motions.list) {
    const k = Math.max(0, t / ms);
    if (id === 'locked')
      for (const [x, y] of (data as { cells: Point[] }).cells)
        put(x, y, { scaleX: 1 + 0.12 * pulse(k), scaleY: 1 + 0.12 * pulse(k) });
    // столбики трогаются, когда место под ними уже освободилось
    if (id === 'face') slide((data as FaceBurst).moves, portion(k, 0.4, 1));
    if (id === 'gulp') slide((data as Gulp).moves, portion(k, 0.45, 0.95));
    if (id === 'choke') slide((data as Gulp).moves, portion(k, 0.55, 0.9));
    if (id === 'pull') slide((data as { moves: MovedBlock[] }).moves, easeIn(k) * 0.4 + k * 0.6);
    // «Вдох»: сначала всё натянулось, потом разом сорвалось
    if (id === 'inhale') slide((data as { moves: MovedBlock[] }).moves, portion(k, 0.05, 0.7));
  }
  // перед «Вдохом» и рывком за фигурой блоки тянутся к кубу
  const charge = progressOf(motions, 'inhaleCharge') ?? progressOf(motions, 'miss');
  if (charge !== null)
    for (const { x, y } of blocksWhere(field, () => true)) {
      const far = Math.hypot(center[0] - x - 0.5, center[1] - y - 0.5),
        // ближних тянет сильнее, дрожат все
        near = 1 - 0.5 * portion(far, 4, 11),
        shiver = 0.05 * Math.sin(charge * 70 + x * 3 + y) * charge;
      put(x, y, leanPose([x + 0.5, y + 0.5], center, 0.34 * easeOut(charge) * near + shiver));
    }
  // перед взрывом оболочка сжимается
  const closing = motions.list.find(m => m.id === 'shellClosed');
  if (closing)
    for (const [x, y] of (closing.data as { cells: Point[] }).cells) {
      const squeeze = 0.12 * easeIn(closing.t / closing.ms);
      put(x, y, {
        dx: (center[0] - x - 0.5) * squeeze * 0.25,
        dy: (center[1] - y - 0.5) * squeeze * 0.25,
        scaleX: 1 - squeeze,
        scaleY: 1 - squeeze,
      });
    }
  return poses;
}

export function drawBuild(c: Canvas, scene: Scene, battle: SingularityBattle, shot: Shot, calm: boolean) {
  if (shot.isGone) return;
  const { field, core, status } = battle,
    { motions } = scene,
    [x, y] = centerOf(core),
    ending = motions.list.find(m => m.id === (status === 'lost' ? 'lost' : 'won'));
  if (status === 'lost' || (ending && ending.t > 0)) {
    if (!ending) return;
    const until = status === 'lost' ? LOST_FALL : WON_FALL - 0.06,
      k = portion(ending.t / ending.ms, 0.1, until);
    drawSucked(
      c,
      blocksWhere(field, () => true),
      [x - 0.5, y - 0.5],
      k,
      CELL,
      {
        calm,
        stagger: 0.45,
        turns: 0.8,
      },
    );
    return;
  }
  const turn = buildTurn(scene),
    [cx, cy] = toPoints([x, y]);
  c.save();
  // без движения: старое место растворяется, новое проступает
  if (turn && calm) c.globalAlpha = Math.max(0.15, 1 - Math.abs(turn));
  else if (turn) {
    c.translate(cx, cy);
    c.rotate(turn);
    c.translate(-cx, -cy);
  }
  const poses = calm ? new Map<number, BlockPose>() : movingBlocks(scene, battle);
  scene.layer.draw(c, field, CELL, poses.size ? new Set(poses.keys()) : undefined);
  for (const [index, pose] of poses) {
    const at = cellAt(field, index);
    drawPosedBlock(c, ...at, blockAt(field, ...at)!.look, CELL, pose);
  }
  c.restore();
}

// ---------- фигура ----------
const STRETCH = 0.2; // у самого куба
const INHALE_STRETCH = 0.22; // добавка, пока он набирает воздух
const LANDS_AT = 0.75; // когда после поворота входа фигура проступает у нового края

export function drawPiece(c: Canvas, scene: Scene, battle: SingularityBattle, calm: boolean) {
  const { flyer, field, core, threat } = battle,
    turning = progressOf(scene.motions, 'entryTurn') ?? 1;
  if (!flyer || turning < LANDS_AT) return;
  // место посадки: тёмная подложка гасит всё, что светится под ним
  const cells = flyerCells(landingOf(field, flyer));
  for (const color of ['#04050cb8', flyer.look + '3a']) {
    c.fillStyle = color;
    for (const [x, y] of cells) c.fillRect(x * CELL, y * CELL, CELL, CELL);
  }
  outlineCells(c, cells, CELL, flyer.look);
  if (calm) {
    drawFlyer(c, flyer, CELL);
    return;
  }
  const [cx, cy] = centerOf(core),
    [x, y] = flyerCenter(flyer),
    along = vectorOf(flyer.dir),
    far = Math.abs((cx - x) * along[0] + (cy - y) * along[1]) - core.size / 2,
    near = 1 - portion(far, 1, 7),
    isInhaled = threat?.kind === 'inhale',
    inhale = isInhaled ? INHALE_STRETCH * scene.tension * (0.7 + 0.3 * Math.sin(scene.breath * 2)) : 0;
  c.save();
  c.translate(scene.drift.dx * CELL, scene.drift.dy * CELL);
  c.globalAlpha = 0.3 + 0.7 * easeOut(portion(turning, LANDS_AT, 1));
  drawFlyer(c, flyer, CELL, stretchOf(flyer, STRETCH * near * near + inhale));
  c.restore();
}

// тянется назад: передний край стоит точно на своей клетке
function stretchOf(flyer: Flyer, amount: number) {
  const along = vectorOf(flyer.dir),
    cells = flyerCells(flyer),
    front = Math.max(...cells.map(([x, y]) => x * along[0] + y * along[1])),
    middle = cells.reduce((sum, [x, y]) => sum + (along[0] ? y : x), 0) / cells.length,
    pivot: Point = along[0] ? [front * along[0], middle] : [middle, front * along[1]];
  // клетка растёт от середины: сдвигаем на половину прироста назад
  return (x: number, y: number): BlockPose => {
    const { dx, dy, ...size } = stretchPose([x, y], pivot, along, amount);
    return { ...size, dx: dx - (along[0] * amount) / 2, dy: dy - (along[1] * amount) / 2 };
  };
}
