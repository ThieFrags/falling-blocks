/** Хранитель времени: сова-часы рядом с полем, её приёмы и что от них происходит на поле */
import type { Point } from '../../../../domain/types';
import { KEEPER } from '../../../../domain/config/modes/legend-keeper';
import type { PlacedBlock } from '../../../../domain/arena/field';
import { type Flyer, flyerCells } from '../../../../domain/arena/flight';
import { fullLines } from '../../../../domain/arena/lines';
import { CLEAR_MS } from '../../../../domain/arena/mechanics/clear-rows';
import { type CopyAim, aimCopy } from '../../../../domain/arena/mechanics/copy-drop';
import { type MoveRecord, isTapeFull, moveMs, poseAt } from '../../../../domain/arena/mechanics/move-record';
import {
  type KeeperBattle,
  type KeeperEvent,
  forecastCopy,
  likelyEcho,
  nextMove,
} from '../../../../domain/mechanics/legends/keeper/keeper-copy';
import { random, reducedMotion } from '../../../common/dom';
import { drawBlocks, drawFlyer, drawLanding, drawWell, outlineCells } from '../arena-painter';
import { drawDamage, drawFlash, drawShockwave, shakeOffset } from '../effects/impact';
import { type Spark, burst, drawSparks, tickSparks } from '../effects/sparks';
import type { LegendScenery, LegendView } from '../legend-view';
import {
  type Motions,
  addMotion,
  createMotions,
  easeIn,
  easeInOut,
  easeOut,
  motionsOf,
  portion,
  progressOf,
  pulse,
  startMotion,
  stopMotion,
} from '../motion';
import { type DialMode, drawDial } from './keeper-dial';
import {
  REPLAY_PAUSE_MS,
  drawBreak,
  drawContour,
  drawCopyFall,
  drawFlight,
  drawNextContour,
  drawRailMark,
  drawReplay,
  drawRowPlans,
  drawWarning,
  isNearFlyer,
} from './keeper-field';
import { BRASS, CELL, DIAL, FIELD, GHOST, GLOW, SIZE, TEAL, fieldPoint } from './keeper-layout';
import {
  GEAR_HALF,
  type OwlPose,
  drawOwlBack,
  drawOwlFront,
  drawSpirit,
  drawTower,
  lidOf,
  put,
} from './keeper-owl';
import { gearSprite } from './keeper-sprites';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;
type Told = KeeperBattle['events'][number];

const MS = {
  record: 640,
  tick: 420,
  ghostOut: 760,
  wipe: 420,
  slam: 170,
  lock: 170,
  land: 340,
  crumble: KEEPER.copy.breakMs,
  shift: 170, // ряды над собранными опускаются
  hurt: 620,
  damage: 950,
  win: 3400,
  lose: 2600,
};
const COPY_HOLD_MS = 80; // копия висит на месте, пока логика не положит её на поле
const QUARTER = 90;
const CRACK_SHARE = 0.17; // столько здоровья стоит каждая новая трещина

interface FallingGear {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  spin: number;
  color: 'brass' | 'mint';
}

interface SectorMove {
  record: MoveRecord;
  sector: number;
}
interface CopyMove extends SectorMove {
  aim: CopyAim;
  start: Point[];
  hardenMs: number;
  fallMs: number;
}

interface Scene {
  motions: Motions;
  clock: number;
  hand: number;
  handAt: number; // деление, на котором стрелка была в прошлый кадр
  replayMs: number;
  ghostAlpha: number; // призрак гаснет, пока рядом живая фигура
  sparks: Spark[];
  gears: FallingGear[];
  later: { ms: number; run: () => void }[];
}

const sectorAngle = (sector: number) => sector * QUARTER + QUARTER / 2;

// полная запись держится, пока эхо не улеглось и не собрало ряды
const modeOf = ({ cycle, copy }: KeeperBattle): DialMode =>
  cycle.turn !== null ? 'repeat' : copy || isTapeFull(cycle.tape) ? 'echo' : cycle.rest ? 'rest' : 'record';

function dialText(battle: KeeperBattle) {
  const { cycle, copy } = battle;
  switch (modeOf(battle)) {
    case 'rest':
      return `ОТДЫХ ${cycle.rest}`;
    case 'echo':
      return copy ? (copy.movesLeft > 1 ? `ЧЕРЕЗ ${copy.movesLeft} ХОДА` : 'ПОСЛЕ ХОДА') : 'ЭХО';
    case 'repeat':
      return 'ПОВТОР';
    default:
      return 'ЗАПИСЬ';
  }
}

// на каком делении стрелка: копия, которую ждём или роняем, иначе следующее пустое
function activeSector(scene: Scene, battle: KeeperBattle) {
  const { copy, cycle } = battle,
    [falling] = motionsOf<CopyMove>(scene.motions, 'copyFall');
  const sector =
    copy?.sector ??
    falling?.data.sector ??
    cycle.turn ??
    (isTapeFull(cycle.tape) ? scene.handAt : cycle.tape.records.length);
  return Math.min(sector, cycle.tape.size - 1);
}

// ---------- события ----------
function flashRow(scene: Scene, blocks: PlacedBlock[]) {
  for (const { x, y, look } of blocks) {
    const [px, py] = fieldPoint([x + 0.5, y + 0.5]);
    burst(scene.sparks, px, py, [look.startsWith('#') ? look : '#9aa0ad', '#ffffff'], {
      count: 3,
      speed: 150,
      size: 6,
    });
  }
}

// на сколько рядов опустился каждый ряд после очистки
function dropsAfter(blocks: PlacedBlock[], height: number) {
  const gone = new Set(blocks.map(block => block.y)),
    drops = Array<number>(height).fill(0);
  let to = height - 1;
  for (let y = height - 1; y >= 0; y--) if (!gone.has(y)) drops[to--] = to + 1 - y;
  return drops;
}

function startCopyFall(
  scene: Scene,
  battle: KeeperBattle,
  event: Extract<KeeperEvent, { kind: 'copyFell' }>,
) {
  const { record, aim, hardenMs, fallMs } = event,
    sector = battle.cycle.turn ?? Math.max(0, battle.cycle.tape.records.indexOf(record));
  // эхо вылетает из часов, призрак твердеет там, где летел
  const pose = poseAt(record, scene.replayMs),
    [dx, dy] = [(DIAL.x - FIELD.x) / CELL - 1, (DIAL.y - FIELD.y) / CELL - 1];
  const start = flyerCells(
    battle.phase ? { ...pose, y: Math.min(pose.y, aim.to.y) } : { ...aim.from, x: dx, y: dy },
  );
  const ms = hardenMs + fallMs + COPY_HOLD_MS;
  startMotion<CopyMove>(scene.motions, 'copyFall', ms, { record, sector, aim, start, hardenMs, fallMs });
}

function landCopy(scene: Scene, cells: Point[]) {
  stopMotion(scene.motions, 'copyFall');
  startMotion(scene.motions, 'land', MS.land, cells);
  const low = Math.max(...cells.map(cell => cell[1]));
  for (const [x, y] of cells)
    if (y === low) {
      const [px, py] = fieldPoint([x + 0.5, y + 1]);
      burst(scene.sparks, px, py, [GHOST, GLOW], { count: 5, speed: 170, size: 5, life: 420 });
    }
}

function burstCase(scene: Scene) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    burst(
      scene.sparks,
      DIAL.x + Math.cos(a) * 80,
      DIAL.y + Math.sin(a) * 80,
      ['#dff6f7', '#8cc6cf', '#ffffff'],
      {
        count: 9,
        speed: 300,
        size: 9,
        life: 1100,
      },
    );
  }
}

function spillGears(scene: Scene) {
  scene.gears = Array.from({ length: 16 }, (_, i) => ({
    x: DIAL.x + random(-70, 70),
    y: DIAL.y + random(-50, 50),
    vx: random(-190, 150),
    vy: random(-330, -90),
    size: random(0.9, 2.2),
    turn: random(0, Math.PI),
    spin: random(-7, 7),
    color: i % 4 ? 'brass' : 'mint',
  }));
}

function react(scene: Scene, battle: KeeperBattle, event: Told) {
  const { motions, sparks } = scene;
  switch (event.kind) {
    case 'spawned':
      // стенд начинает со второй фазы без ожидания: фигура уже летит, превращение закрыло бы поле
      if (progressOf(motions, 'phase') === null) break;
      stopMotion(motions, 'phase');
      scene.later = [];
      break;
    case 'slammed':
      startMotion(motions, 'slam', MS.slam, event);
      break;
    case 'locked':
      startMotion(motions, 'lock', MS.lock, event.cells);
      break;
    case 'recorded':
      startMotion<SectorMove>(motions, 'record', MS.record, event);
      break;
    case 'struck':
      startMotion<SectorMove>(motions, 'strike', KEEPER.strikeMs, event);
      break;
    case 'rewound':
      startMotion(motions, 'rewind', KEEPER.rewindMs);
      break;
    case 'ghostOut':
      startMotion<SectorMove>(motions, 'ghostOut', MS.ghostOut, event);
      scene.replayMs = -MS.ghostOut;
      break;
    case 'copyFell':
      startCopyFall(scene, battle, event);
      break;
    case 'copyLanded':
      landCopy(scene, event.cells);
      break;
    case 'copyBroke': {
      stopMotion(motions, 'copyFall');
      startMotion(motions, 'crumble', MS.crumble, event.aim);
      for (const cell of flyerCells(event.aim.to)) {
        const [x, y] = fieldPoint([cell[0] + 0.5, cell[1] + 0.5]);
        burst(sparks, x, y, [GHOST, KEEPER.copy.look], { count: 8, speed: 190 });
      }
      break;
    }
    case 'wiped':
      startMotion(motions, 'wipe', MS.wipe);
      break;
    case 'cleared':
      flashRow(scene, event.blocks);
      startMotion(motions, 'shift', MS.shift, dropsAfter(event.blocks, battle.field.height));
      break;
    case 'damaged':
      startMotion(motions, 'hurt', MS.hurt);
      addMotion(motions, 'damage', MS.damage, event);
      burst(sparks, DIAL.x, DIAL.y, ['#dff6f7', BRASS.light, BRASS.base], { count: 18, speed: 240, size: 6 });
      break;
    case 'phase':
      startMotion(motions, 'phase', KEEPER.openMs);
      scene.later.push({ ms: KEEPER.openMs * 0.42, run: () => burstCase(scene) });
      break;
    case 'won':
      startMotion(motions, 'win', MS.win);
      scene.later.push({ ms: MS.win * 0.3, run: () => spillGears(scene) });
      break;
    case 'lost':
      startMotion(motions, 'lose', MS.lose);
      break;
    case 'rescued':
      flashRow(scene, event.blocks);
  }
}

// ---------- вкладка «Облик» ----------
function play(scene: Scene, battle: KeeperBattle, id: string) {
  const { tape } = battle.cycle,
    { motions } = scene;
  Object.assign(scene, { gears: [], later: [] });
  motions.list = [];
  const sector = battle.copy?.sector ?? 0,
    record = tape.records[sector],
    aim = aimCopy(battle.field, record, KEEPER.copy.look);
  const events: Record<string, () => Told> = {
    record: () => ({ kind: 'recorded', record: tape.records[tape.size - 1], sector: tape.size - 1 }),
    strike: () => ({ kind: 'struck', record, sector }),
    rewind: () => ({ kind: 'rewound' }),
    ghostOut: () => ({ kind: 'ghostOut', record, sector }),
    wipe: () => ({ kind: 'wiped' }),
    phase: () => ({ kind: 'phase', phase: 1 }),
    win: () => ({ kind: 'won' }),
    lose: () => ({ kind: 'lost', blocks: [] }),
    crumble: () => ({ kind: 'copyBroke', aim }),
    hurt: () => ({ kind: 'damaged', points: 24, source: 'rows', at: [5, 16] }),
  };
  if (id === 'tick') startMotion(motions, 'tick', MS.tick);
  else if (id === 'replay') {
    scene.replayMs = 0;
    startMotion(motions, 'replay', moveMs(record) + REPLAY_PAUSE_MS); // рисует сам ход, анимация только отмеряет время
  } else if (id === 'copyFall') {
    const { hardenMs, fallMs } = KEEPER.copy;
    startCopyFall(scene, battle, { kind: 'copyFell', record, aim, hardenMs, fallMs });
    scene.later.push({ ms: hardenMs + fallMs, run: () => landCopy(scene, flyerCells(aim.to)) });
  } else react(scene, battle, events[id]());
}

// ---------- время ----------
function tick(scene: Scene, battle: KeeperBattle, dt: number) {
  const { motions } = scene,
    isOpen = battle.phase > 0;
  for (const step of [...scene.later]) {
    step.ms -= dt;
    if (step.ms > 0) continue;
    scene.later.splice(scene.later.indexOf(step), 1);
    step.run();
  }
  // часы: вперёд, во второй фазе быстрее и назад; кончился бой, встали
  const rate = battle.status === 'play' && progressOf(motions, 'lose') === null ? (isOpen ? -1.7 : 1) : 0,
    win = progressOf(motions, 'win') ?? (battle.status === 'won' ? 1 : null);
  scene.clock +=
    dt * (progressOf(motions, 'rewind') !== null ? -9 : win === null ? rate : 1 - portion(win, 0, 0.25));
  scene.replayMs += dt;
  const { copy } = battle,
    // занята ли призраком та же часть поля: ниже контура он всё равно не опустится
    isHidden =
      !copy ||
      battle.cycle.turn === null ||
      scene.replayMs < 0 ||
      isNearFlyer(copy.record, forecastCopy(battle)!.copy.y, scene.replayMs, battle.flyer);
  scene.ghostAlpha += ((isHidden ? 0 : 1) - scene.ghostAlpha) * Math.min(1, dt / 70);
  const sector = activeSector(scene, battle),
    away = ((sectorAngle(sector) - scene.hand + 540) % 360) - 180;
  if (sector !== scene.handAt && battle.status === 'play') {
    scene.handAt = sector;
    if (progressOf(motions, 'tick') === null) startMotion(motions, 'tick', MS.tick);
  }
  scene.hand += away * Math.min(1, dt / 90);
  tickSparks(scene.sparks, dt, 420);
  for (const gear of scene.gears) {
    gear.vy += (900 * dt) / 1000;
    gear.x += (gear.vx * dt) / 1000;
    gear.y += (gear.vy * dt) / 1000;
    gear.turn += (gear.spin * dt) / 1000;
    const floor = SIZE.height - GEAR_HALF * gear.size;
    if (gear.y < floor) continue;
    gear.y = floor;
    gear.vy *= -0.38;
    gear.vx *= 0.7;
    gear.spin *= 0.6;
  }
}

// ---------- поза ----------
function poseOf(scene: Scene, battle: KeeperBattle): OwlPose {
  const { motions, clock } = scene,
    k = (id: string) => progressOf(motions, id),
    strike = k('strike'),
    hurt = k('hurt'),
    rewind = k('rewind'),
    phase = k('phase'),
    ghostOut = k('ghostOut'),
    ticked = k('tick'),
    win = k('win') ?? (battle.status === 'won' ? 1 : null),
    lose = k('lose') ?? (battle.status === 'lost' ? 1 : null);
  const unfold = battle.phase ? (phase === null ? 1 : easeOut(portion(phase, 0.45, 0.8))) : 0;
  const isOpen = unfold > 0;
  const pose: OwlPose = {
    clock,
    isOpen,
    unfold,
    wing: 0,
    headY: Math.sin(motions.time / 1100) * 2,
    tilt: Math.sin(motions.time / 2600) * 0.035,
    spin: 0,
    // в передышку дремлет
    lid: Math.max(lidOf(motions.time, isOpen), battle.cycle.rest ? 0.55 : 0),
    mood: 'calm',
    squash: 0,
    swing: Math.sin((clock / 1000) * Math.PI) * (isOpen ? 0.42 : 0.26),
    fallen: 0,
  };
  if (ticked !== null) {
    // маленький кивок вслед за стрелкой
    pose.headY += pulse(ticked) * 7;
    pose.tilt += Math.sin(ticked * Math.PI * 2) * 0.09;
  }
  if (strike !== null) {
    // вдох, удар, отдача
    pose.wing = easeOut(portion(strike, 0, 0.2)) * (1 - easeInOut(portion(strike, 0.32, 0.6)));
    pose.headY += -14 * pulse(portion(strike, 0, 0.26)) + 12 * pulse(portion(strike, 0.2, 0.42));
    pose.squash = pulse(portion(strike, 0.18, 0.4));
    Object.assign(pose, { mood: 'keen', lid: strike < 0.2 ? 0.75 * (1 - strike * 5) : 0 });
  }
  if (ghostOut !== null) {
    pose.squash = pulse(portion(ghostOut, 0, 0.5)) * 0.8;
    pose.mood = 'keen';
    pose.lid = 0;
  }
  if (rewind !== null) {
    pose.spin = reducedMotion() ? 0 : -easeInOut(rewind) * 2; // голова проворачивается, как умеют только совы
    Object.assign(pose, { mood: 'keen', lid: 0, swing: Math.sin(rewind * Math.PI * 10) * 0.5 });
  }
  if (phase !== null) {
    const shake = reducedMotion() ? 0 : portion(phase, 0, 0.4) * (phase < 0.42 ? 1 : 0);
    pose.tilt += Math.sin(phase * 170) * 0.09 * shake;
    pose.headY +=
      16 * portion(phase, 0, 0.4) * (phase < 0.45 ? 1 : 0) - 18 * pulse(portion(phase, 0.42, 0.75));
    pose.squash = phase < 0.42 ? portion(phase, 0.1, 0.4) : 0;
    pose.mood = phase < 0.42 ? 'hurt' : 'keen';
    pose.lid = 0;
  }
  if (hurt !== null) {
    pose.mood = 'hurt';
    pose.squash = Math.max(pose.squash, 1 - hurt);
    pose.headY += 10 * (1 - easeOut(hurt));
    pose.tilt += reducedMotion() ? 0 : Math.sin(hurt * 26) * 0.13 * (1 - hurt);
  }
  if (win !== null) {
    pose.mood = win < 0.3 ? 'hurt' : 'dead';
    pose.lid = 0.45 * portion(win, 0.3, 0.5);
    pose.fallen = easeIn(portion(win, 0.3, 0.62));
    pose.swing *= 1 - portion(win, 0, 0.3);
    pose.unfold *= 1 - 0.45 * easeIn(portion(win, 0.45, 0.7));
  }
  if (lose !== null) {
    pose.mood = 'smug';
    pose.tilt = 0.12 * easeOut(portion(lose, 0.1, 0.4));
    pose.headY = 0;
  }
  return pose;
}

// ---------- поле ----------
function drawFrame(c: Canvas, { width, height }: { width: number; height: number }) {
  const [w, h] = [width * CELL, height * CELL];
  c.fillStyle = '#120c16';
  c.fillRect(FIELD.x - 9, 0, w + 18, FIELD.y + h + 12);
  c.fillStyle = TEAL.base;
  c.fillRect(FIELD.x - 7, 2, w + 14, FIELD.y - 4);
  c.fillStyle = TEAL.soft;
  c.fillRect(FIELD.x - 7, 2, w + 14, 3);
  c.fillStyle = BRASS.dark;
  c.fillRect(FIELD.x - 6, FIELD.y - 2, 4, h + 10);
  c.fillRect(FIELD.x + w + 2, FIELD.y - 2, 4, h + 10);
  c.fillStyle = BRASS.base;
  c.fillRect(FIELD.x - 6, FIELD.y + h + 2, w + 12, 6);
  c.fillStyle = BRASS.light;
  c.fillRect(FIELD.x - 6, FIELD.y + h + 2, w + 12, 2);
}

// Волна от удара часов: ряд за рядом подпрыгивает
function bellPose(strike: number | null) {
  if (strike === null || strike < 0.22 || reducedMotion()) return null;
  const front = (strike - 0.22) * 46;
  return (x: number, y: number) => {
    const far = Math.hypot((DIAL.x - FIELD.x) / CELL - x, (DIAL.y - FIELD.y) / CELL - y),
      k = portion(front - far + 5, 0, 5);
    return { dy: k > 0 && k < 1 ? -0.42 * pulse(k) : 0 };
  };
}

function drawClearing(c: Canvas, battle: KeeperBattle) {
  const rows = battle.steps.length && battle.stage === 'resolve' ? fullLines(battle.field) : [];
  if (!rows.length || battle.steps[0].ms > CLEAR_MS) return;
  const k = 1 - battle.steps[0].ms / CLEAR_MS,
    width = battle.field.width * CELL;
  c.save();
  c.globalAlpha = 0.25 + 0.7 * k;
  c.fillStyle = '#ffffff';
  for (const y of rows) c.fillRect((width / 2) * (1 - k), y * CELL, width * k, CELL);
  c.restore();
}

function drawArena(c: Canvas, scene: Scene, battle: KeeperBattle) {
  const { motions } = scene,
    { field, flyer, cycle, copy } = battle,
    k = (id: string) => progressOf(motions, id);
  const strike = k('strike'),
    ghostOut = k('ghostOut'),
    [falling] = motionsOf<CopyMove>(motions, 'copyFall'),
    [shift] = motionsOf<number[]>(motions, 'shift');
  drawWell(c, field, CELL);
  const wave = bellPose(strike),
    slide = shift ? 1 - easeIn(shift.t / shift.ms) : 0;
  drawBlocks(
    c,
    field,
    CELL,
    wave ?? (shift ? (_, y) => (shift.data[y] ? { dy: -shift.data[y] * slide } : null) : undefined),
  );
  drawClearing(c, battle);
  for (const { data, t, ms } of motionsOf<{ from: Flyer; to: Flyer }>(motions, 'slam')) {
    c.fillStyle = data.to.look;
    c.globalAlpha = 0.35 * (1 - t / ms);
    for (const [x, y] of flyerCells(data.from))
      c.fillRect(x * CELL + 3, y * CELL, CELL - 6, (data.to.y - data.from.y) * CELL);
    c.globalAlpha = 1;
  }
  for (const [id, color] of [
    ['lock', '#ffffff'],
    ['land', GHOST],
  ])
    for (const { data, t, ms } of motionsOf<Point[]>(motions, id)) {
      c.globalAlpha = 0.7 * (1 - t / ms);
      c.fillStyle = color;
      for (const [x, y] of data) c.fillRect(x * CELL, y * CELL, CELL, CELL);
      c.globalAlpha = 1;
      if (id === 'land') outlineCells(c, data, CELL, GHOST, { width: 2 + 5 * (1 - t / ms) });
    }

  const isBusy = ['phase', 'rewind', 'win', 'lose'].some(id => k(id) !== null);
  const plan = copy && !falling && !isBusy && battle.status === 'play' ? forecastCopy(battle) : null;
  if (plan && flyer) drawRowPlans(c, plan, field.width);
  if (plan) {
    const appear =
      strike !== null ? portion(strike, 0.86, 1) : ghostOut !== null ? portion(ghostOut, 0.5, 1) : 1;
    if (plan.nextCopy && appear === 1) drawNextContour(c, plan.nextCopy, copy!.sector + 1);
    // пока до падения больше хода, контур спокойнее
    drawContour(c, plan, copy!.sector, motions.time, appear * (copy!.movesLeft > 1 ? 0.65 : 1));
    if (cycle.turn !== null && scene.replayMs > 0 && scene.ghostAlpha > 0.01)
      drawReplay(c, copy!.record, plan.copy.y, scene.replayMs, scene.ghostAlpha);
  }
  // место живой фигуры поверх контуров копий, сама фигура поверх всего
  if (battle.status === 'play') drawLanding(c, battle, CELL);
  if (falling) {
    const { aim, start, hardenMs, fallMs } = falling.data;
    drawCopyFall(c, aim, start, falling.t, hardenMs, fallMs);
  }
  if (flyer) {
    drawFlyer(c, flyer, CELL);
    if (cycle.turn !== null) outlineCells(c, flyerCells(flyer), CELL, '#ffffff', { width: 2 });
  }
  if (plan && strike === null) drawWarning(c, plan);
  for (const { data, t, ms } of motionsOf<CopyAim>(motions, 'crumble')) drawBreak(c, data, t / ms);
}

// Время останавливается: от совы по полю расходится круг, за которым нет цвета
function drawFrozen(c: Canvas, k: number, { width, height }: { width: number; height: number }) {
  const [x, y] = [DIAL.x - FIELD.x, DIAL.y - FIELD.y],
    radius = 90 + 560 * easeInOut(portion(k, 0.1, 0.75));
  c.save();
  c.beginPath();
  c.rect(0, 0, width * CELL, height * CELL);
  c.clip();
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.save();
  c.globalCompositeOperation = 'saturation';
  c.fillStyle = '#808080';
  c.fill();
  c.restore();
  c.fillStyle = '#c9b68a30';
  c.fill();
  c.strokeStyle = GHOST;
  c.lineWidth = 4;
  c.globalAlpha = 1 - portion(k, 0.6, 0.8);
  c.stroke();
  c.restore();
}

// ---------- весь кадр ----------
function draw(scene: Scene, c: Canvas, battle: KeeperBattle) {
  const { motions } = scene,
    { cycle, copy } = battle,
    k = (id: string) => progressOf(motions, id);
  const strike = k('strike'),
    hurt = k('hurt'),
    rewind = k('rewind'),
    phase = k('phase'),
    ghostOut = k('ghostOut'),
    ticked = k('tick'),
    lose = k('lose') ?? (battle.status === 'lost' ? 1 : null),
    win = k('win') ?? (battle.status === 'won' ? 1 : null),
    [recording] = motionsOf<SectorMove>(motions, 'record'),
    pose = poseOf(scene, battle),
    active = activeSector(scene, battle);

  for (const [id, power, from] of [
    ['hurt', 7, 0],
    ['land', 5, 0],
    ['strike', 9, 0.2],
    ['phase', 13, 0.42],
  ] as const) {
    const at = k(id);
    if (at === null || at < from) continue;
    const [dx, dy] = shakeOffset(portion(at, from, id === 'hurt' || id === 'land' ? 1 : from + 0.3), power);
    c.translate(dx, dy);
  }

  drawTower(c, scene.clock);
  drawFrame(c, battle.field);
  if (copy && lose === null && win === null) {
    drawRailMark(c, copy.record, copy.sector, false, motions.time);
    const next = nextMove(battle);
    if (next) drawRailMark(c, next, copy.sector + 1, true, motions.time);
  }
  c.save();
  c.translate(FIELD.x, FIELD.y);
  drawArena(c, scene, battle);
  if (lose !== null) drawFrozen(c, lose, battle.field);
  c.restore();

  drawOwlBack(c, pose);
  const tremble = ticked === null ? 0 : Math.sin(ticked * Math.PI * 5) * 7 * (1 - ticked),
    share = battle.hp / battle.maxHp;
  drawDial(c, {
    records: cycle.tape.records.map((record, i) => (recording?.data.sector === i ? null : record)),
    active,
    mode: modeOf(battle),
    text: dialText(battle),
    isStill: reducedMotion(),
    likely: battle.status === 'play' ? likelyEcho(battle) : null,
    doneBefore: cycle.turn ?? 0,
    hand: scene.hand + tremble - (rewind === null ? 0 : 1080 * easeInOut(rewind)),
    isOpen: pose.isOpen,
    cracks: Math.max(Math.ceil((1 - share) / CRACK_SHARE), hurt === null ? 0 : 1),
    isEmpty: win !== null && win > 0.36,
    clock: Math.abs(scene.clock),
    flash:
      strike !== null
        ? pulse(portion(strike, 0.36, 0.66))
        : ghostOut !== null
          ? pulse(portion(ghostOut, 0, 0.45))
          : recording
            ? pulse(portion(recording.t / recording.ms, 0.8, 1)) * 0.6
            : 0,
    wipe: k('wipe'),
  });
  drawOwlFront(c, pose);

  drawOverlay(c, scene, battle, { strike, ghostOut, phase, rewind, win });
}

function drawOverlay(
  c: Canvas,
  { motions, sparks, gears }: Scene,
  battle: KeeperBattle,
  k: Record<'strike' | 'ghostOut' | 'phase' | 'rewind' | 'win', number | null>,
) {
  if (k.strike !== null && k.strike > 0.2) {
    for (const delay of [0.2, 0.28, 0.36]) {
      const wave = portion(k.strike, delay, delay + 0.42);
      if (wave > 0 && wave < 1) drawShockwave(c, DIAL.x, DIAL.y, 560, wave, delay > 0.3 ? GLOW : BRASS.light);
    }
  }
  if (k.rewind !== null) drawRewindArrows(c, k.rewind);
  for (const { data, t, ms } of motionsOf<SectorMove>(motions, 'record')) {
    const { m, x, y } = data.record;
    drawFlight(c, data.record, data.sector, flyerCells({ m, x, y }), easeIn(t / ms) * 0.4 + (t / ms) * 0.6);
  }
  if (k.strike !== null && k.strike > 0.55 && battle.copy) {
    // выбранный силуэт летит туда, где ляжет копия
    const [{ data }] = motionsOf<SectorMove>(motions, 'strike'),
      plan = forecastCopy(battle)!;
    if (k.strike < 0.92)
      drawFlight(c, data.record, data.sector, flyerCells(plan.copy), 1 - portion(k.strike, 0.55, 0.92));
  }
  if (k.ghostOut !== null && k.ghostOut < 0.95) {
    const [{ data }] = motionsOf<SectorMove>(motions, 'ghostOut'),
      way = portion(k.ghostOut, 0.15, 0.95),
      column = { m: data.record.m, x: data.record.x, y: 0 },
      // к метке своего столбца на балке: у входа уже стоит живая фигура
      low = Math.max(...flyerCells(column).map(cell => cell[1])),
      above = flyerCells({ ...column, y: -low - 1 }),
      ex = above.reduce((sum, cell) => sum + fieldPoint(cell)[0] + CELL / 2, 0) / above.length,
      ey = FIELD.y,
      visible = 1 - portion(k.ghostOut, 0.75, 0.95);
    drawFlight(c, data.record, data.sector, above, 1 - way, visible);
    // призрак вырастает из корпуса и уносит фигуру к верху поля
    const at = easeInOut(way),
      x = DIAL.x + (ex - DIAL.x) * at,
      y = DIAL.y + (ey - DIAL.y) * at - Math.sin(at * Math.PI) * 70;
    drawSpirit(c, x, y + 8, 5 - 3 * at, 0.9 * portion(k.ghostOut, 0, 0.2) * visible, motions.time);
  }
  if (k.phase !== null && k.phase > 0.4) {
    drawFlash(c, SIZE.width, SIZE.height, portion(k.phase, 0.4, 0.62), GHOST + 'a0');
    drawShockwave(c, DIAL.x, DIAL.y, 420, portion(k.phase, 0.42, 0.8), GLOW);
  }
  for (const gear of gears)
    put(c, gearSprite(gear.color), gear.x, gear.y, { size: gear.size, turn: gear.turn });
  drawSparks(c, sparks);
  for (const { data, t, ms } of motionsOf<{ points: number; at: Point | null }>(motions, 'damage')) {
    const [x, y] = data.at ? fieldPoint(data.at) : [DIAL.x, DIAL.y];
    drawDamage(c, x, y, data.points, t / ms, BRASS.light);
  }
}

// двойная стрелка назад, как на кассетном магнитофоне
function drawRewindArrows(c: Canvas, k: number) {
  c.save();
  c.globalAlpha *= pulse(k);
  const x = FIELD.x + 5 * CELL - easeInOut(k) * 26 + 13,
    y = FIELD.y + 8 * CELL;
  for (const [color, grow] of [
    ['#120c16', 5],
    [GHOST, 0],
  ] as const) {
    c.fillStyle = color;
    c.strokeStyle = color;
    c.lineWidth = grow * 2;
    c.lineJoin = 'round';
    for (const dx of [-30, 14]) {
      c.beginPath();
      c.moveTo(x + dx + 34, y - 28);
      c.lineTo(x + dx, y);
      c.lineTo(x + dx + 34, y + 28);
      c.closePath();
      c.fill();
      if (grow) c.stroke();
    }
  }
  c.restore();
}

function createScene(): LegendScenery<KeeperBattle> {
  const scene: Scene = {
    motions: createMotions(),
    clock: 0,
    hand: QUARTER / 2,
    handAt: 0,
    replayMs: 0,
    ghostAlpha: 0,
    sparks: [],
    gears: [],
    later: [],
  };
  return {
    motions: scene.motions,
    react: (battle, event) => react(scene, battle, event),
    play: (battle, id) => play(scene, battle, id),
    tick: (battle, dt) => tick(scene, battle, dt),
    draw: (c, battle) => draw(scene, c, battle),
  };
}

export const keeperView: LegendView<KeeperBattle> = {
  size: SIZE,
  board: { ...FIELD, cell: CELL },
  accent: GLOW,
  moves: [
    { id: 'tick', name: 'Тиканье' },
    { id: 'record', name: 'Запись фигуры' },
    { id: 'strike', name: 'Бой часов и выбор эха', phases: [0] },
    { id: 'phase', name: 'Корпус раскрывается', phases: [1] },
    { id: 'rewind', name: 'Перемотка стрелок', phases: [1] },
    { id: 'ghostOut', name: 'Выход призрака', phases: [1] },
    { id: 'replay', name: 'Призрак повторяет ход', phases: [1] },
    { id: 'copyFall', name: 'Копия твердеет и падает' },
    { id: 'crumble', name: 'Копии нет места' },
    { id: 'wipe', name: 'Запись стирается' },
    { id: 'hurt', name: 'Боль: стекло трескается' },
    { id: 'win', name: 'Победа: часы встали' },
    { id: 'lose', name: 'Поражение: время замерло' },
  ],
  createScene,
};
