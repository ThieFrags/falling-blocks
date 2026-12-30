/** Близнецы: два живых глаза за краями поля */
import type { Point } from '../../../../domain/types';
import { TWINS } from '../../../../domain/config/modes/legend-twins';
import type { PlacedBlock } from '../../../../domain/arena/field';
import { flyerCells, landingOf } from '../../../../domain/arena/flight';
import { landingAt } from '../../../../domain/arena/mechanics/center-launch';
import { type Side, SIDES } from '../../../../domain/arena/mechanics/split-field';
import {
  TWINS_PHASE,
  type TwinsBattle,
  favouriteOf,
  patienceOf,
} from '../../../../domain/mechanics/legends/twins/twins-battle';
import { reducedMotion } from '../../../common/dom';
import { drawBlocks, drawWell } from '../arena-painter';
import { drawDamage, drawFlash, drawShockwave, shakeOffset } from '../effects/impact';
import { type Spark, burst, drawSparks, tickSparks } from '../effects/sparks';
import type { LegendScenery, LegendView } from '../legend-view';
import {
  addMotion,
  createMotions,
  easeInOut,
  easeOut,
  motionsOf,
  portion,
  progressOf,
  startMotion,
} from '../motion';
import { EYE_COLORS, paintEye } from './twins-eye';
import { type Faces, calmFace, faceNow, followFaces } from './twins-faces';
import {
  type Shown,
  type Trail,
  collapseOf,
  drawFlyers,
  drawGoneBlocks,
  drawReadyRows,
  drawTrails,
  flightOffset,
  poseIn,
} from './twins-field';
import { CELL, MIDDLE, SIZE, WELL, edgeOf, eyeCorner, eyePoint, inward } from './twins-layout';
import {
  EYE_ACCENT,
  drawBand,
  drawCircle,
  drawEyeHealth,
  drawPatience,
  drawTarget,
  drawThreat,
} from './twins-marks';
import { LOST_MS, TWINS_MOVES, playMove } from './twins-moves';
import { drawNerves } from './twins-nerves';

const PAIN_MS = 620,
  BLOCKED_MS = 280,
  SENT_MS = 420,
  TRAIL_MS = 200,
  CLEARED_MS = 280,
  COLLAPSE_MS = 180,
  DAMAGE_MS = 1100,
  LOCK_MS = 170,
  SHED_MS = TWINS.rageMs - TWINS.rageShedAtMs,
  SHAKE_MS = 360;
const DROP_PULL = 2600; // с какой силой искры собранного ряда тянет к глазу

function createScene(): LegendScenery<TwinsBattle> {
  const motions = createMotions();
  const sparks: Spark[] = [];
  const drops: Record<Side, Spark[]> = { up: [], down: [] }; // урон летит к своему глазу
  let faces: Faces | null = null;
  let plans: { ms: number; run: () => void }[] = [];

  const later = (ms: number, run: () => void) => void plans.push({ ms, run });
  const shake = (power: number) => startMotion(motions, 'shake', SHAKE_MS, power);

  function pain(side: Side, points: number) {
    startMotion(motions, `pain-${side}`, PAIN_MS);
    addMotion(motions, 'damage', DAMAGE_MS, { side, points });
    const [x, y] = eyePoint(side);
    burst(sparks, x, y + inward(side) * 20, ['#ffffff', '#ffd9d0', '#ff7a80'], { count: 16, speed: 230 });
    shake(3 + points / 14);
  }

  function close(side: Side, blocks: PlacedBlock[]) {
    startMotion(motions, `closing-${side}`, TWINS.closeMs);
    if (blocks.length) addMotion(motions, 'crumble', TWINS.closeMs, blocks);
    shake(10);
    const [x, y] = eyePoint(side);
    burst(sparks, x, y, [...EYE_COLORS[side].iris.slice(1), '#ffffff'], {
      count: 40,
      speed: 300,
      life: 1100,
    });
  }

  const react: LegendScenery<TwinsBattle>['react'] = (battle, event) => {
    switch (event.kind) {
      case 'slammed':
        addMotion<Trail>(motions, 'trail', TRAIL_MS, event);
        break;
      case 'locked':
        addMotion(motions, 'lock', LOCK_MS, event.cells);
        break;
      case 'cleared': {
        const rows = [...new Set(event.blocks.map(({ y }) => y))],
          side: Side = rows[0] < battle.field.height / 2 ? 'up' : 'down';
        addMotion(motions, 'cleared', CLEARED_MS, event.blocks);
        startMotion(motions, `collapse-${side}`, COLLAPSE_MS, collapseOf(battle, side, rows));
        for (const { x, y, look } of event.blocks)
          burst(
            drops[side],
            WELL.x + (x + 0.5) * CELL,
            WELL.y + (y + 0.5) * CELL,
            [look, EYE_ACCENT[side], '#ffffff'],
            { count: 3, speed: 150, size: 6, life: 700 },
          );
        break;
      }
      case 'damaged':
        // без места удар нанёс приём стенда: тогда больно тому, кто закрывается
        if (event.at) pain(event.at[1] < battle.field.height / 2 ? 'up' : 'down', event.points);
        break;
      case 'sent':
        startMotion(motions, 'sent', SENT_MS, event.side);
        break;
      case 'blocked':
        startMotion(motions, 'blocked', BLOCKED_MS, event);
        for (const side of event.sides) startMotion(motions, `blocked-${side}`, BLOCKED_MS);
        break;
      case 'squint':
        startMotion(motions, `squint-${event.side}`, TWINS.squintMs);
        break;
      case 'pushed': {
        startMotion(motions, `pushed-${event.side}`, TWINS.pushMs);
        shake(9);
        for (let i = 0; i < 10; i++)
          burst(sparks, WELL.x + (i + 0.5) * CELL, edgeOf(event.side), [TWINS.flesh, '#ffe6da', '#8f2c42'], {
            count: 3,
            speed: 170,
          });
        break;
      }
      case 'grown':
        // стенд может открыть сразу ярость, а событие второй фазы придёт следом
        if (battle.phase === TWINS_PHASE.unison) startMotion(motions, 'grown', TWINS.nerveMs);
        break;
      case 'unison':
        startMotion(motions, 'unison', TWINS.unisonMs);
        break;
      case 'split':
        startMotion(motions, 'split', TWINS.splitMs);
        break;
      case 'closed':
        close(event.side, event.blocks);
        break;
      case 'enraged':
        startMotion(motions, `enraged-${event.side}`, TWINS.rageMs);
        break;
      case 'shed':
        addMotion(motions, 'shed', SHED_MS, event.blocks);
        startMotion(
          motions,
          `collapse-${event.side}`,
          SHED_MS,
          collapseOf(
            battle,
            event.side,
            Array.from({ length: TWINS.rageShedRows }, (_, i) =>
              event.side === 'up' ? i : battle.field.height - 1 - i,
            ),
          ),
        );
        shake(6);
        break;
      case 'rescued':
        if (event.blocks.length) addMotion(motions, 'crumble', TWINS.closeMs, event.blocks);
        break;
      case 'won': {
        // событие «закрыт» приходит только первому глазу, последним кончается бой
        const last = SIDES.find(side => (faces?.[side].faded ?? 0) < 0.5);
        if (last) close(last, []);
        break;
      }
      case 'lost':
        startMotion(motions, 'lost', LOST_MS);
        break;
      default:
    }
  };

  // что показать вместо настоящей фигуры: на «Облике» она прогуливается по столбцам
  function shownFlyers(battle: TwinsBattle): Shown[] {
    const { flyer, partner, wait } = battle;
    if (!flyer) return [];
    const walk = progressOf(motions, 'gaze'),
      dx = walk === null ? 0 : Math.round(Math.sin(walk * Math.PI * 2) * 3);
    const list: Shown[] = [{ flyer: { ...flyer, x: flyer.x + dx }, side: wait ? null : (flyer.dir as Side) }];
    if (partner) list.unshift({ flyer: { ...partner.flyer, x: partner.flyer.x + dx }, side: 'up' });
    return list;
  }

  // Каждый смотрит туда, куда фигура ляжет у него. Если она досталась другому, провожает её саму
  function targetOf(battle: TwinsBattle, side: Side): Point | null {
    const shown = shownFlyers(battle),
      own = shown.find(s => s.side === side) ?? shown.find(s => !s.side) ?? shown[0];
    if (!own) return null;
    const { flyer } = own,
      isMine = !own.side || own.side === side,
      cells = flyerCells(isMine ? landingAt(battle.field, flyer, side) : flyer),
      flight = motionsOf<Point>(motions, 'flight')[0],
      lead = flight ? flightOffset(flight.t / flight.ms, flight.data) * CELL : 0,
      middle = (axis: 0 | 1) => cells.reduce((sum, cell) => sum + cell[axis], 0) / cells.length + 0.5;
    if (lead) return [WELL.x + middle(0) * CELL, MIDDLE + lead];
    return [WELL.x + middle(0) * CELL, WELL.y + middle(1) * CELL];
  }

  // «Веко по ходам»: счёт для показа, настоящий не меняется
  function shownNeglect(battle: TwinsBattle): Record<Side, number> {
    const k = progressOf(motions, 'lids');
    if (k === null) return battle.neglect;
    const count = Math.min(patienceOf(battle) - 1, Math.floor(k * (patienceOf(battle) + 0.4)));
    return { up: count, down: count };
  }

  const ready = (battle: TwinsBattle) =>
    (faces ??= { up: calmFace(battle, 'up'), down: calmFace(battle, 'down') });

  function drawEyes(c: CanvasRenderingContext2D, battle: TwinsBattle, shown: Faces) {
    for (const side of SIDES) {
      const { look, push } = faceNow(motions, battle, side, shown[side]),
        [x, y] = eyeCorner(side),
        breath = look.faded > 0.5 ? 0 : Math.sin(motions.time * 0.0017 + (side === 'up' ? 0 : 2)) * 1.6;
      c.save();
      c.translate(x, Math.round(y + push + breath));
      paintEye(c, look);
      c.restore();
    }
  }

  function drawNerveStrands(c: CanvasRenderingContext2D, battle: TwinsBattle, shown: Faces) {
    const grown = progressOf(motions, 'grown'),
      unison = progressOf(motions, 'unison'),
      split = progressOf(motions, 'split'),
      reach = (side: Side) => (grown === null ? shown[side].reach : easeInOut(portion(grown, 0, 0.85))),
      isDry = (side: Side) => !battle.eyes[side].hp,
      whip = (side: Side) => (reducedMotion() || isDry(side) || battle.phase !== TWINS_PHASE.rage ? 0 : 1);
    if (Math.max(reach('up'), reach('down')) < 0.02) return;
    drawNerves(c, {
      time: motions.time,
      reach: { up: reach('up'), down: reach('down') },
      dry: { up: isDry('up'), down: isDry('down') },
      whip: { up: whip('up'), down: whip('down') },
      pulse: split ?? (unison !== null && unison > 0.6 ? portion(unison, 0.6, 1) : null),
    });
  }

  function drawTargets(c: CanvasRenderingContext2D, battle: TwinsBattle) {
    if (battle.status !== 'play' || progressOf(motions, 'split') !== null) return;
    for (const { flyer, side } of shownFlyers(battle)) {
      if (side) drawTarget(c, landingOf(battle.field, flyer), side);
      else for (const eye of SIDES) drawTarget(c, landingAt(battle.field, flyer, eye), eye);
    }
  }

  // поле в своих координатах: клетка 0,0 в углу
  function drawField(c: CanvasRenderingContext2D, battle: TwinsBattle) {
    c.save();
    c.translate(WELL.x, WELL.y);
    c.beginPath();
    c.rect(0, 0, WELL.width, WELL.height);
    c.clip();
    drawBlocks(c, battle.field, CELL, poseIn(motions, battle));
    drawReadyRows(c, battle, motions.time);
    drawGoneBlocks(c, motions);
    drawTargets(c, battle);
    drawTrails(c, motions);
    for (const { data, t, ms } of motionsOf<Point[]>(motions, 'lock')) {
      c.fillStyle = `rgb(255 255 255 / ${0.6 * (1 - t / ms)})`;
      for (const [x, y] of data) c.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
    drawFlyers(c, motions, shownFlyers(battle));
    c.restore();
  }

  function drawImpacts(c: CanvasRenderingContext2D, battle: TwinsBattle) {
    const sent = motionsOf<Side>(motions, 'sent')[0];
    if (sent) {
      // отправка: полоса света уходит к выбранному глазу
      const k = sent.t / sent.ms,
        y = MIDDLE + inward(sent.data) * -1 * easeOut(k) * CELL * 7;
      c.globalAlpha = 0.35 * (1 - k);
      c.fillStyle = EYE_ACCENT[sent.data];
      c.fillRect(WELL.x, y - 8, WELL.width, 16);
      c.globalAlpha = 1;
    }
    const unison = progressOf(motions, 'unison');
    if (unison !== null && unison > 0.6) {
      const k = portion(unison, 0.6, 1);
      drawShockwave(c, SIZE.width / 2, MIDDLE, 190, k, '#fff3d6');
      drawFlash(c, SIZE.width, SIZE.height, 0.45 + k * 0.55, '#fff3d6');
    }
    for (const side of SIDES) {
      const [x, y] = eyePoint(side),
        enraged = progressOf(motions, `enraged-${side}`),
        closing = progressOf(motions, `closing-${side}`);
      if (enraged !== null && enraged > 0.45)
        drawShockwave(c, x, y, 330, portion(enraged, 0.45, 1), '#ff5d6c');
      if (closing !== null && closing < 0.45)
        drawShockwave(c, x, y, 260, portion(closing, 0, 0.45), EYE_ACCENT[side]);
    }
    const lost = battle.status === 'lost' ? (progressOf(motions, 'lost') ?? 1) : progressOf(motions, 'lost');
    if (lost !== null) drawDarkness(c, battle, lost);
  }

  // чернота зрачков заливает поле с обеих сторон
  function drawDarkness(c: CanvasRenderingContext2D, battle: TwinsBattle, k: number) {
    c.save();
    c.beginPath();
    c.rect(WELL.x, WELL.y, WELL.width, WELL.height);
    c.clip();
    c.fillStyle = '#120c16';
    c.globalAlpha = 0.82;
    for (const side of SIDES) {
      if (!battle.eyes[side].hp) continue;
      const depth = WELL.height * 0.55 * easeInOut(portion(k, 0.25, 1));
      for (let x = 0; x < WELL.width; x += 6) {
        const bulge =
            Math.cos((x / WELL.width - 0.5) * 2.2) * depth + Math.sin(x * 0.12 + motions.time * 0.003) * 6,
          size = Math.max(0, Math.round(bulge / 6) * 6);
        c.fillRect(WELL.x + x, side === 'up' ? WELL.y : WELL.y + WELL.height - size, 6, size);
      }
    }
    c.restore();
  }

  function drawPanels(c: CanvasRenderingContext2D, battle: TwinsBattle, shown: Faces) {
    const ignored = shownNeglect(battle);
    for (const side of SIDES) {
      const { hp, maxHp } = battle.eyes[side];
      drawEyeHealth(c, side, hp, maxHp, shown[side].hp);
      if (hp) drawPatience(c, side, ignored[side], patienceOf(battle), motions.time);
    }
    if (battle.phase === TWINS_PHASE.unison) drawCircle(c, battle.circle);
    motionsOf<{ side: Side; points: number }>(motions, 'damage').forEach(({ data, t, ms }) => {
      const [x, y] = eyePoint(data.side);
      drawDamage(c, x + 108, y + (data.side === 'up' ? 40 : 0), data.points, t / ms, EYE_ACCENT[data.side]);
    });
  }

  return {
    motions,
    react,
    play: (battle, id) => {
      plans = [];
      playMove({ motions, react: event => react(battle, event), later, pain }, battle, id);
    },
    tick(battle, dt) {
      for (const plan of plans) plan.ms -= dt;
      const due = plans.filter(plan => plan.ms <= 0);
      plans = plans.filter(plan => plan.ms > 0);
      for (const { run } of due) run();
      const targets = { up: targetOf(battle, 'up'), down: targetOf(battle, 'down') };
      followFaces(ready(battle), battle, targets, shownNeglect(battle), dt);
      tickSparks(sparks, dt, 260);
      for (const side of SIDES) {
        const [x, y] = eyePoint(side);
        tickSparks(drops[side], dt, 0, { x, y, force: DROP_PULL });
      }
    },
    draw(c, battle) {
      const shown = ready(battle),
        jolt = motionsOf<number>(motions, 'shake')[0];
      if (jolt) c.translate(...shakeOffset(jolt.t / jolt.ms, jolt.data));
      drawEyes(c, battle, shown);
      drawNerveStrands(c, battle, shown);
      c.save();
      c.translate(WELL.x, WELL.y);
      drawWell(c, battle.field, CELL, '#0a0d1ae6'); // глаз просвечивает сквозь поле
      c.restore();
      drawBand(c, battle, motions.time, favouriteOf(battle));
      drawField(c, battle);
      c.strokeStyle = '#4a3346';
      c.lineWidth = 3;
      c.strokeRect(WELL.x - 1.5, WELL.y - 1.5, WELL.width + 3, WELL.height + 3);
      const ignored = shownNeglect(battle);
      for (const side of SIDES)
        if (battle.status === 'play' && battle.eyes[side].hp && ignored[side] === patienceOf(battle) - 1)
          drawThreat(c, side, motions.time);
      drawImpacts(c, battle);
      for (const list of [sparks, drops.up, drops.down]) drawSparks(c, list);
      drawPanels(c, battle, shown);
    },
  };
}

export const twinsView: LegendView<TwinsBattle> = {
  size: SIZE,
  accent: '#f2b134',
  moves: TWINS_MOVES,
  createScene,
};
