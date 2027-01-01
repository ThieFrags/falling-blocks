/** Магнитуда: картинка боя. Подкова обнимает поле, лицо у края тянет постройку к себе */
import type { Point } from '../../../../domain/types';
import { MAGNITUDE, MAGNITUDE_LOOKS } from '../../../../domain/config/modes/legend-magnitude';
import { type MovedBlock, type PlacedBlock, blocksWhere } from '../../../../domain/arena/field';
import { stripLines } from '../../../../domain/arena/mechanics/gray-strip';
import { flightEnd, placeOf } from '../../../../domain/arena/mechanics/pinned-block';
import { type MagnitudeBattle, isWarning } from '../../../../domain/mechanics/legends/magnitude/turn-poles';
import { reducedMotion } from '../../../common/dom';
import { hexOf } from '../../field/block';
import {
  type BlockPose,
  drawBlocks,
  drawFlyer,
  drawLanding,
  drawPosedBlock,
  drawWell,
  outlineCells,
} from '../arena-painter';
import { drawDamage, drawFlash, drawShockwave, shakeOffset } from '../effects/impact';
import { type Spark, burst, drawSparks, tickSparks } from '../effects/sparks';
import type { LegendScenery, LegendView } from '../legend-view';
import {
  createMotions,
  easeIn,
  easeInOut,
  easeOut,
  mix,
  motionsOf,
  portion,
  progressOf,
  pulse,
} from '../motion';
import { drawCountdown, drawDial, drawPickaxe, drawPickaxes, drawSteps } from './magnet-badge';
import { SCRAP, drawBody, drawScrap } from './magnet-body';
import {
  drawClamp,
  drawCrack,
  drawFilings,
  drawInnerLines,
  drawLitRow,
  drawOuterLines,
  drawPoleGlow,
  drawSpeedLines,
  drawStrip,
  flicker,
  scatter,
} from './magnet-field';
import { type HeadPose, LIDS, type Mouth, drawHead } from './magnet-head';
import {
  AXIS_LENGTH,
  CELL,
  FIELD,
  POLES,
  type Pole,
  SIZE,
  headCenter,
  pointOnAxis,
} from './magnitude-layout';
import {
  type FlipData,
  type HurtData,
  MAGNITUDE_MOVES,
  type RowsData,
  type TurnData,
  playMove,
  reactTo,
} from './magnitude-moves';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const SPARK_COLORS = ['#fff3b0', '#ffc23a', '#ff9d2e', '#ffffff'];
const DUST = ['#c9ced9', '#939db3', '#6c7489', '#e8ecf5'];
const ACCENT = '#ff5d6c';
const DAMAGE_SCALE = 1.7;
const PICKAXE_PIXEL = 2.5; // кирка над полем крупнее, чем в запасе

// Перелёт в долях анимации: присесть, разогнаться, удариться, осесть
const CROUCH = 0.16,
  IMPACT = 0.56;
const flightAt = (k: number) =>
  k < CROUCH
    ? -0.02 * pulse(k / CROUCH)
    : easeIn(portion(k, CROUCH, IMPACT)) * (1 - 0.02 * pulse(portion(k, IMPACT, 0.8)));

// «Облик» показывает туда и обратно: первая и последняя части это обычный ход
const PREVIEW_PART = 0.44;
const previewPart = (k: number) => (k < 0.5 ? portion(k, 0, PREVIEW_PART) : portion(k, 1 - PREVIEW_PART, 1));

function createScene(): LegendScenery<MagnitudeBattle> {
  const motions = createMotions(),
    sparks: Spark[] = [];
  let next: (() => void) | null = null; // что показать следом на «Облике»

  const at = (id: string) => progressOf(motions, id);
  const dataOf = <D>(id: string) => motionsOf<D>(motions, id)[0]?.data;

  // насколько сейчас тянет верхний полюс, 0…1
  function upNow(battle: MagnitudeBattle) {
    const base = battle.schedule.dir === 'up' ? 1 : 0,
      wake = at('wake'),
      flip = at('flip');
    if (wake !== null) {
      if (!dataOf<TurnData>('wake').isPreview) return mix(1 - base, base, easeInOut(wake));
      const go = easeInOut(previewPart(wake));
      return wake < 0.5 ? mix(base, 1 - base, go) : mix(1 - base, base, go);
    }
    if (flip !== null && dataOf<FlipData>('flip').isPreview) return flip < 0.5 ? 1 - base : base;
    return base;
  }

  // на сколько клеток постройка сейчас не на своём месте
  function flipOffset() {
    const k = at('flip');
    if (k === null) return { offset: 0, isMoving: false, power: 0, way: 1, squash: 0 };
    const { distance, way, isPreview } = dataOf<FlipData>('flip'),
      isBack = isPreview && k >= 0.5,
      part = isPreview ? previewPart(k) : k,
      gone = flightAt(part),
      squash = pulse(portion(part, IMPACT, IMPACT + 0.2));
    const offset = isPreview ? way * distance * (isBack ? 1 - gone : gone) : way * distance * (gone - 1);
    return { offset, isMoving: true, power: portion(part, CROUCH, IMPACT), way: isBack ? -way : way, squash };
  }

  // Рывок: спящий полюс дважды дёргает постройку к себе, она подпрыгивает и садится. В клетках
  function tugNow({ schedule }: MagnitudeBattle) {
    const k = at('surge');
    if (k === null || reducedMotion()) return 0;
    const hop = 0.2 * pulse(portion(k, 0.12, 0.42)) + 0.42 * pulse(portion(k, 0.46, 0.9));
    return schedule.dir === 'up' ? hop : -hop;
  }

  const isBroken = (battle: MagnitudeBattle) => {
    const k = at('phase');
    return battle.phase > 0 && (k === null || k > 0.62);
  };
  const deadness = (battle: MagnitudeBattle) => at('won') ?? (battle.status === 'won' ? 1 : 0);

  function headLook(battle: MagnitudeBattle, pole: Pole, up: number) {
    const awake = pole === 'top' ? up : 1 - up,
      { time } = motions,
      phase = at('phase'),
      hurt = at('hurt'),
      dead = deadness(battle),
      isLost = battle.status === 'lost' || at('lost') !== null,
      isUrgent = battle.schedule.left === 1;
    let lids = Math.round((1 - awake) * LIDS),
      mouth: Mouth = awake > 0.7 ? 'shut' : 'snore';
    if (awake > 0.2 && awake < 0.7) mouth = 'yawn';
    // моргание у каждого своё; перед самой сменой спящий подглядывает
    const blink = (time + (pole === 'top' ? 0 : 1300)) % 3700;
    if (awake === 1 && blink < 130) lids = blink < 65 ? 2 : LIDS;
    if (awake === 0 && isUrgent && time % 1900 > 1250) lids = LIDS - 1;
    if (awake === 1 && isUrgent) mouth = 'snarl';
    const flip = at('flip');
    if (awake > 0.7 && (flip !== null || at('fill') !== null)) mouth = 'open';
    if (at('surge') !== null) {
      mouth = awake > 0.5 ? 'snarl' : 'open';
      if (awake < 0.5) lids = 2;
    }
    if (awake > 0.7 && hurt !== null && hurt > 0.25) {
      mouth = 'hurt';
      lids = 1;
    }
    if (phase !== null) {
      lids = phase < 0.2 ? Math.min(lids, 2) : 0;
      mouth = phase < 0.45 ? 'hurt' : 'roar';
    }
    if (isLost) {
      lids = 0;
      mouth = reducedMotion() || Math.floor(time / 160) % 2 ? 'laugh' : 'roar';
    }
    const flyer = battle.flyer,
      look = flyer
        ? (flyer.x + flyer.m.length / 2 - battle.field.width / 2) / 2.4
        : Math.sin(time / 900) * 1.4;
    const gaze: [number, number] = [
      Math.max(-2, Math.min(2, Math.round(look))),
      hurt === null ? (pole === 'top' ? 1 : -1) : 0,
    ];
    if (dead) {
      lids = 0;
      mouth = 'hurt';
    }
    return {
      pole,
      lids,
      mouth,
      gaze: dead ? ([0, 0] as [number, number]) : gaze,
      isBroken: isBroken(battle),
      isDead: dead > 0.35,
    };
  }

  function headPose(battle: MagnitudeBattle, pole: Pole, up: number): HeadPose {
    const awake = pole === 'top' ? up : 1 - up,
      away = pole === 'top' ? -1 : 1,
      { time } = motions,
      dead = deadness(battle),
      flip = flipOffset(),
      hurt = at('hurt'),
      surge = at('surge'),
      phase = at('phase');
    let dy = Math.round(Math.sin(time / (awake > 0.5 ? 420 : 900) + away) * (awake > 0.5 ? 1 : 1.6)),
      dx = 0,
      scaleX = 1,
      scaleY = 1 + (awake < 0.5 ? Math.sin(time / 900) * 0.02 : 0);
    // тянет к себе: морда подаётся к полю; от удара постройки вжимается
    if (flip.isMoving && awake > 0.5) {
      dy += -away * 4 * pulse(flip.power) + away * 7 * flip.squash;
      scaleY -= 0.16 * flip.squash;
      scaleX += 0.07 * flip.squash;
    }
    if (surge !== null && awake < 0.5 && !reducedMotion()) dy -= away * 7 * pulse(portion(surge, 0.46, 0.9));
    if (hurt !== null && awake > 0.5) {
      const k = portion(hurt, 0.28, 1);
      const [sx, sy] = shakeOffset(k, k ? 9 : 0);
      dx += sx;
      dy += sy + away * 3 * pulse(k);
      scaleX += 0.09 * pulse(Math.min(1, k * 2));
      scaleY -= 0.14 * pulse(Math.min(1, k * 2));
    }
    if (phase !== null) {
      const grow = pulse(portion(phase, 0.45, 1));
      if (!reducedMotion()) dx += Math.sin(time / 17) * (phase < 0.6 ? 4 : 1);
      scaleX += 0.1 * grow;
      scaleY += 0.06 * grow;
    }
    const turn = dead ? away * -0.05 * easeOut(portion(dead, 0.4, 0.6)) : 0;
    return { dx, dy, scaleX, scaleY, turn };
  }

  // ---------- подкова ----------
  function drawMagnet(c: Canvas, battle: MagnitudeBattle, up: number) {
    const dead = deadness(battle),
      phase = at('phase'),
      look = { isBroken: isBroken(battle), isDead: dead > 0.35 },
      wasShaken = phase !== null && phase < 0.62 && !reducedMotion();
    c.save();
    if (wasShaken) c.translate(Math.sin(motions.time / 15) * 3 * phase, 0);
    if (dead > 0.4) {
      // разлом посередине: половины расходятся
      const gap = easeOut(portion(dead, 0.4, 0.62));
      for (const pole of POLES) {
        const away = pole === 'top' ? -1 : 1;
        c.save();
        c.translate(300, SIZE.height / 2 + away * 300);
        c.rotate(away * 0.045 * gap);
        c.translate(-300 - 4 * gap, -SIZE.height / 2 - away * 300 + away * 7 * gap);
        drawBody(c, look, pole);
        c.restore();
      }
    } else drawBody(c, look);
    c.restore();
    if (battle.phase > 0) drawAllScrap(c, dead, phase);
    drawPulse(c, up);
    // прибор вылетает из разлома и падает
    const drop = portion(dead, 0.4, 0.95);
    c.save();
    c.translate(drop * 46, -150 * pulse(portion(drop, 0, 0.5)) + easeIn(drop) * 460);
    if (drop < 1) drawDial(c, up + drop * 9, isWarning(battle));
    c.restore();
  }

  // во время перехода железки слетаются со всех сторон, а после победы осыпаются
  function drawAllScrap(c: Canvas, dead: number, phase: number | null) {
    SCRAP.forEach((item, i) => {
      const start = 0.24 + scatter(i) * 0.3,
        k = phase === null ? 1 : easeIn(portion(phase, start, start + 0.16)),
        far = (1 - k) * 560,
        angle = scatter(i + 7) * 3 - 1.5;
      if (phase !== null && phase < start) return;
      const fall = portion(dead, 0.38 + scatter(i) * 0.14, 0.95),
        left = SIZE.height - 14 - item.y * 2;
      drawScrap(
        c,
        i,
        Math.cos(angle) * far + fall * 26 * (scatter(i + 3) - 0.3),
        Math.sin(angle) * far + left * Math.min(1, easeIn(fall) * 1.3),
        (1 - k) * 9 + fall * 5,
      );
    });
  }

  // сила перетекает по подкове от заснувшего полюса к проснувшемуся
  function drawPulse(c: Canvas, up: number) {
    const k = at('wake');
    if (k === null || up === 0 || up === 1) return;
    c.save();
    for (let i = 0; i < 9; i++) {
      const [x, y] = pointOnAxis((1 - up) * AXIS_LENGTH + (i - 4) * 9);
      c.globalAlpha = 0.5 - Math.abs(i - 4) * 0.1;
      c.fillStyle = i % 2 ? '#ffffff' : '#fff3b0';
      const size = 26 - Math.abs(i - 4) * 4;
      c.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
    }
    c.restore();
  }

  // разряды между витками: только во второй фазе
  function drawArcs(c: Canvas, battle: MagnitudeBattle) {
    if (!isBroken(battle) || deadness(battle) > 0.3 || reducedMotion()) return;
    const beat = Math.floor(motions.time / 80);
    c.save();
    c.strokeStyle = '#d9f6ff';
    c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      if (scatter(beat * 3 + i) < 0.6) continue;
      const along = 60 + scatter(beat + i * 9) * (AXIS_LENGTH - 120);
      c.beginPath();
      for (let j = 0; j < 6; j++) {
        const [x, y] = pointOnAxis(along + j * 6),
          jag = (scatter(beat + j * 5 + i) - 0.5) * 34;
        if (j) c.lineTo(x + jag, y + jag * 0.6);
        else c.moveTo(x + jag, y);
      }
      c.stroke();
    }
    c.restore();
  }

  function drawSnores(c: Canvas, battle: MagnitudeBattle, pole: Pole, up: number) {
    const awake = pole === 'top' ? up : 1 - up;
    if (
      awake > 0.1 ||
      deadness(battle) ||
      battle.status === 'lost' ||
      at('lost') !== null ||
      at('phase') !== null ||
      at('surge') !== null
    )
      return;
    const [x, y] = headCenter(pole);
    c.save();
    c.fillStyle = '#d5dcf0';
    for (let i = 0; i < 3; i++) {
      const k = (motions.time / 2600 + i / 3) % 1,
        s = 1 + Math.round(k * 2),
        zx = Math.round(x + 86 + k * 34 + Math.sin(k * 9) * 5),
        zy = Math.round(y + 8 - k * 30 * (pole === 'top' ? 0.9 : 1));
      c.globalAlpha = pulse(k);
      c.fillRect(zx, zy, s * 5, s);
      c.fillRect(zx, zy + s * 4, s * 5, s);
      for (let d = 1; d < 4; d++) c.fillRect(zx + (4 - d) * s, zy + d * s, s, s);
    }
    c.restore();
  }

  // ---------- поле ----------
  function poseOf(battle: MagnitudeBattle) {
    const { offset, isMoving, squash, way } = flipOffset(),
      held = isMoving ? dataOf<FlipData>('flip').pinned : null,
      release = at('release'),
      flown = release === null ? null : dataOf<MovedBlock>('release'),
      pull = tugNow(battle),
      lost = at('lost'),
      won = deadness(battle),
      loose = reducedMotion() ? 0 : won;
    return (x: number, y: number): BlockPose | null => {
      if (lost !== null || battle.status === 'lost') return { alpha: 0 };
      if (won) {
        // тяга пропала: блоки чуть разъезжаются и повисают
        const k = easeOut(portion(won, 0.35, 1));
        return {
          dx: (scatter(x * 7 + y) - 0.5) * 0.34 * k,
          dy: (scatter(x + y * 5) - 0.5) * 0.34 * k + Math.sin(motions.time / 700 + x) * 0.05 * k,
          turn: (scatter(x * 3 + y * 11) - 0.5) * 0.5 * k * Math.sign(loose || 1),
        };
      }
      if (flown && flown.x === x && flown.y === y)
        return {
          dy: (flown.fromY - y) * (1 - easeIn(Math.min(1, release! * 1.15))),
          turn: (1 - release!) * 2,
        };
      if (held && held[0] === x && held[1] === y)
        return { dx: reducedMotion() ? 0 : Math.sin(motions.time / 21) * 0.05 };
      if (isMoving) return { dy: offset + way * 0.12 * squash, scaleY: 1 - 0.1 * squash };
      return pull ? { dy: pull } : null;
    };
  }

  function drawField(c: Canvas, battle: MagnitudeBattle, up: number) {
    const { field, pin, schedule } = battle,
      { time } = motions,
      dead = deadness(battle),
      surge = at('surge'),
      flip = flipOffset(),
      power =
        Math.max(0, 1 - dead * 3) *
        (0.8 + (flip.isMoving ? 1.6 : 0) + (surge === null ? 0 : 2 * pulse(surge))),
      pose = poseOf(battle);
    drawWell(c, field, CELL);
    for (const pole of POLES) drawPoleGlow(c, pole, (pole === 'top' ? up : 1 - up) * Math.min(1.6, power));
    drawInnerLines(c, time, up, power);

    const fill = at('fill'),
      cells = dataOf<Point[]>('fill') ?? battle.holes,
      panic = at('panic') !== null ? 1 : schedule.left <= 1 ? 0.75 : isWarning(battle) ? 0.35 : 0;
    // пока постройка летит, дырок на поле уже или ещё нет
    if (!flip.isMoving && !dead && at('lost') === null && battle.status !== 'lost')
      cells.forEach((cell, i) => {
        // забиваются по очереди, волной
        const k =
          fill === null ? 0 : portion(fill, (i / cells.length) * 0.35, (i / cells.length) * 0.35 + 0.6);
        if (k < 0.8)
          drawFilings(c, [cell[0], cell[1] + tugNow(battle)], time, fill === null ? panic : 1, k / 0.8);
        if (k < 0.7) return;
        const pop = portion(k, 0.7, 1);
        drawPosedBlock(c, cell[0], cell[1], MAGNITUDE_LOOKS.junk, CELL, {
          scaleX: 0.5 + 0.5 * pop + 0.25 * pulse(pop),
          scaleY: 0.5 + 0.5 * pop + 0.25 * pulse(pop),
        });
      });
    if (
      !flip.isMoving &&
      fill === null &&
      cells.length &&
      panic > 0 &&
      !dead &&
      battle.status === 'play' &&
      at('lost') === null
    )
      outlineCells(c, cells, CELL, `rgba(255, 190, 90, ${0.55 + 0.3 * flicker(time, 130)})`, {
        dash: [5, 4],
      });

    if (flip.isMoving && flip.power > 0 && flip.power < 1 && !reducedMotion())
      drawSpeedLines(
        c,
        blocksWhere(field, () => true).map(({ x, y }): Point => [x, y]),
        flip.offset,
        flip.way,
        flip.power,
      );
    drawBlocks(c, field, CELL, pose);
    if (!dead && at('lost') === null && battle.status !== 'lost')
      drawStrips(c, battle, flip.offset + tugNow(battle));
    drawRows(c);
    drawPin(c, battle, pin && placeOf(field, pin.block));

    if (
      battle.flyer &&
      battle.status === 'play' &&
      !dead &&
      !flip.isMoving &&
      fill === null &&
      at('lost') === null
    ) {
      drawLanding(c, battle, CELL);
      drawFlyer(c, battle.flyer, CELL);
    }
    drawSlam(c);
    drawTorn(c, battle);
    drawShards(c);
    drawPick(c);
  }

  function drawStrips(c: Canvas, battle: MagnitudeBattle, offset: number) {
    const weld = at('weld'),
      fresh = dataOf<number[]>('weld') ?? [];
    for (const line of stripLines(battle.field, MAGNITUDE_LOOKS.strip)) {
      const k = weld !== null && fresh.includes(line) ? weld : 1;
      // лист металла наезжает от краёв, шов посередине вспыхивает
      const half = (FIELD.width / 2) * easeOut(portion(k, 0, 0.6));
      c.save();
      c.beginPath();
      c.rect(0, (line + offset) * CELL, half, CELL);
      c.rect(FIELD.width - half, (line + offset) * CELL, half, CELL);
      c.clip();
      drawStrip(c, line, offset);
      c.restore();
      if (k >= 1 || k < 0.5) continue;
      const heat = 1 - portion(k, 0.5, 1);
      c.fillStyle = `rgba(255, 236, 160, ${heat})`;
      c.fillRect(FIELD.width / 2 - 26 * heat, (line + offset) * CELL, 52 * heat, CELL);
    }
  }

  function drawRows(c: Canvas) {
    const k = at('rows');
    if (k === null) return;
    const { rows, strips } = dataOf<RowsData>('rows');
    for (const line of strips) drawCrack(c, line, k, rows.includes(line - 1) ? -1 : 1);
    for (const line of rows) drawLitRow(c, line, k);
  }

  function drawPin(c: Canvas, battle: MagnitudeBattle, place: Point | null) {
    if (
      !place ||
      deadness(battle) ||
      battle.status !== 'play' ||
      at('lost') !== null ||
      at('release') !== null
    )
      return;
    const [x, y] = place,
      wall: Pole = y < battle.field.height / 2 ? 'top' : 'bottom',
      mark = at('mark'),
      isGripping = battle.pin!.isStuck || at('flip') !== null;
    c.save();
    if (mark !== null) {
      // отметка падает на клетку сверху
      const s = 1 + 2 * (1 - easeOut(mark));
      c.translate((x + 0.5) * CELL, (y + 0.5) * CELL);
      c.scale(s, s);
      c.translate(-(x + 0.5) * CELL, -(y + 0.5) * CELL);
      c.globalAlpha = Math.min(1, mark * 3);
    }
    drawClamp(c, x, y, motions.time, isGripping ? 1 : 0, wall);
    // куда блок улетит, когда отлипнет
    if (battle.pin!.isStuck && at('flip') === null)
      outlineCells(c, [flightEnd(battle.field, place, battle.schedule.dir)], CELL, '#ffe14a', {
        dash: [6, 4],
      });
    c.restore();
  }

  function drawSlam(c: Canvas) {
    const k = at('slam');
    if (k !== null) {
      const { from, to, look } = dataOf<{ from: Point[]; to: Point[]; look: string }>('slam');
      c.save();
      c.globalAlpha = 0.35 * (1 - k);
      c.fillStyle = look;
      to.forEach(([x, y], i) => {
        const y0 = from[i][1];
        const narrow = 3 + k * 9;
        c.fillRect(x * CELL + narrow, Math.min(y, y0) * CELL, CELL - narrow * 2, Math.abs(y - y0) * CELL);
      });
      c.restore();
    }
    const lock = at('lock');
    if (lock === null) return;
    c.save();
    c.globalAlpha = 0.6 * (1 - lock);
    c.fillStyle = '#ffffff';
    for (const [x, y] of dataOf<Point[]>('lock')) c.fillRect(x * CELL, y * CELL, CELL, CELL);
    c.restore();
  }

  // поражение: оба полюса рвут постройку пополам
  function drawTorn(c: Canvas, battle: MagnitudeBattle) {
    const k = at('lost');
    if (k === null) return;
    const { height } = battle.field;
    for (const block of dataOf<PlacedBlock[]>('lost')) {
      const { x, y, look } = block,
        isUp = scatter(x * 5 + y) > 0.5,
        start = 0.12 + scatter(x + y * 13) * 0.3,
        fly = easeIn(portion(k, start, start + 0.42)),
        rumble = reducedMotion() ? 0 : Math.sin(motions.time / 17 + x * 3 + y) * 0.07 * portion(k, 0, 0.12);
      drawPosedBlock(c, x, y, look, CELL, {
        dx: rumble + (battle.field.width / 2 - 0.5 - x) * fly * 0.6,
        dy: ((isUp ? -1.6 : height + 0.6) - y) * fly,
        turn: fly * 5 * (scatter(x) - 0.5),
        scaleX: 1 - 0.55 * fly,
        scaleY: 1 + 0.6 * pulse(fly) - 0.5 * fly,
        alpha: fly >= 1 ? 0 : 1,
      });
    }
  }

  // осколки полосы: каждый блок раскалывается надвое
  function drawShards(c: Canvas) {
    const k = at('shards');
    if (k === null) return;
    for (const { x, y } of dataOf<PlacedBlock[]>('shards'))
      for (const side of [-1, 1]) {
        const seed = x * 9 + y * 5 + side,
          s = k * 0.9;
        c.save();
        c.globalAlpha = 1 - portion(k, 0.55, 1);
        c.translate(
          (x + 0.5 + side * 0.2 + side * (0.6 + scatter(seed) * 2) * s) * CELL,
          (y + 0.5 - (1.4 + scatter(seed + 4) * 2) * s * CELL * 0.06 + 9 * s * s) * CELL,
        );
        c.rotate(side * s * (2 + scatter(seed + 8) * 5));
        c.fillStyle = '#565d70';
        c.fillRect(-7, -10, 14, 20);
        c.fillStyle = '#9aa3b6';
        c.fillRect(-6, -9, 11, 16);
        c.fillStyle = '#dfe5f2';
        c.fillRect(-6, -9, 11, 3);
        c.restore();
      }
  }

  function drawPick(c: Canvas) {
    const k = at('pickaxe');
    if (k === null) return;
    const { x, y, look } = dataOf<PlacedBlock>('pickaxe'),
      swing = k < 0.5 ? mix(1.1, -0.5, easeIn(portion(k, 0.1, 0.5))) : -0.5 + 0.4 * portion(k, 0.5, 0.8);
    if (k < 0.5) drawPosedBlock(c, x, y, look, CELL, {});
    c.save();
    c.globalAlpha = 1 - portion(k, 0.75, 1);
    // крутится вокруг конца рукояти
    c.translate((x + 2.6) * CELL, (y + 1.1) * CELL);
    c.rotate(swing);
    c.translate(-21 * PICKAXE_PIXEL, -20 * PICKAXE_PIXEL);
    drawPickaxe(c, PICKAXE_PIXEL);
    c.restore();
  }

  // ---------- искры ----------
  const toCanvas = ([x, y]: Point): Point => [FIELD.x + (x + 0.5) * CELL, FIELD.y + (y + 0.5) * CELL];

  function impact(cells: Point[], way: number) {
    for (const cell of cells) {
      const [x, y] = toCanvas(cell);
      burst(sparks, x, y + (way * CELL) / 2, DUST, { count: 14, speed: 230, size: 8, life: 760 });
    }
    // пыль сыплется со всей стены, даже если упёрся один столбец
    const wall = FIELD.y + (way < 0 ? 0 : FIELD.height);
    for (let x = 0; x < MAGNITUDE.field.width; x++)
      burst(sparks, FIELD.x + (x + 0.5) * CELL, wall, DUST, { count: 5, speed: 110, size: 6, life: 700 });
  }

  return {
    motions,
    react(battle, event) {
      reactTo(motions, battle, event);
      if (event.kind === 'cleared')
        for (const { x, y, look } of event.blocks)
          burst(sparks, ...toCanvas([x, y]), [hexOf(look), '#ffffff'], { count: 5, speed: 170, size: 5 });
      if (event.kind === 'stripsBroken')
        for (const { x, y } of event.blocks)
          burst(sparks, ...toCanvas([x, y]), DUST, { count: 4, speed: 210, size: 5 });
    },
    play(battle, id) {
      const { flip, shatter } = playMove(motions, battle, id);
      next = id === 'turn' ? flip : id === 'crack' ? shatter : null;
      sparks.length = 0;
    },
    tick(battle, dt) {
      const flip = at('flip');
      if (flip !== null) {
        const data = dataOf<FlipData>('flip'),
          part = data.isPreview ? previewPart(flip) : flip,
          due = (data.isPreview && flip >= 0.5 ? 1 : 0) + (part >= IMPACT ? 1 : 0);
        if (due > data.hits) {
          const isBack = data.hits > 0;
          data.hits = due;
          const cells = isBack
            ? data.touching.map(([x]): Point => [x, data.way < 0 ? battle.field.height - 1 : 0])
            : data.touching;
          impact(cells, isBack ? -data.way : data.way);
        }
      }
      if (next && at('fill') === null && at('rows') === null) {
        next();
        next = null;
      }
      const pick = at('pickaxe');
      if (pick !== null && pick >= 0.5 && pick - dt / 500 < 0.5) {
        const { x, y, look } = dataOf<PlacedBlock>('pickaxe');
        burst(sparks, ...toCanvas([x, y]), [hexOf(look), ...SPARK_COLORS], { count: 18, speed: 220 });
      }
      const phase = at('phase');
      if (phase !== null && phase > 0.24 && phase < 0.62)
        burst(sparks, ...pointOnAxis(scatter(motions.time) * AXIS_LENGTH), SPARK_COLORS, {
          count: 3,
          speed: 260,
        });
      if (isBroken(battle) && !deadness(battle) && scatter(Math.floor(motions.time / 90)) > 0.86)
        burst(sparks, ...pointOnAxis(120 + scatter(motions.time) * 70), SPARK_COLORS, {
          count: 2,
          speed: 90,
          size: 3,
        });
      tickSparks(sparks, dt, upNow(battle) > 0.5 ? -260 : 260);
    },
    draw(c, battle) {
      const up = upNow(battle),
        flip = flipOffset(),
        phase = at('phase'),
        hurts = motionsOf<HurtData>(motions, 'hurt'),
        dead = deadness(battle);
      const [sx, sy] = flip.squash > 0 ? shakeOffset(1 - flip.squash, 9) : [0, 0];
      c.translate(sx, sy);
      drawOuterLines(c, motions.time, up, Math.max(0, 1 - dead * 3) * (flip.isMoving ? 1.5 : 1));
      drawMagnet(c, battle, up);
      drawArcs(c, battle);

      c.save();
      c.fillStyle = '#120c16';
      c.fillRect(FIELD.x - 4, FIELD.y - 2, FIELD.width + 8, FIELD.height + 4);
      c.translate(FIELD.x, FIELD.y);
      c.beginPath();
      c.rect(-CELL, -CELL / 3, FIELD.width + CELL * 2, FIELD.height + (CELL * 2) / 3);
      c.clip();
      drawField(c, battle, up);
      c.restore();

      for (const pole of POLES) {
        drawHead(c, headLook(battle, pole, up), headPose(battle, pole, up));
        drawSnores(c, battle, pole, up);
      }
      drawSparks(c, sparks);
      const { left, every, dir } = battle.schedule,
        way = dir === 'up' ? -1 : 1;
      if (battle.status === 'play' && !dead) {
        drawSteps(c, left, every, -way);
        if (left > 0 && left <= MAGNITUDE.warningPieces && !flip.isMoving)
          drawCountdown(c, left, -way, motions.time, at('badge'));
        drawPickaxes(c, battle.pickaxes);
      }
      for (const { t, ms, data } of hurts) drawHit(c, t / ms, data, up);
      if (phase !== null) drawPhase(c, phase);
      if (dead > 0.36 && dead < 0.6)
        drawShockwave(c, 44, SIZE.height / 2, 260, portion(dead, 0.38, 0.6), '#ffffff');
    },
  };

  // урон летит от ряда к бодрствующему лицу и бьёт его
  function drawHit(c: Canvas, k: number, { points, at: from }: HurtData, up: number) {
    const [x, y] = headCenter(up > 0.5 ? 'top' : 'bottom'),
      [x0, y0] = toCanvas(from),
      fly = portion(k, 0, 0.28);
    if (fly < 1) {
      for (let i = 0; i < 7; i++) {
        const t = easeIn(Math.max(0, fly - i * 0.05));
        c.fillStyle = i % 2 ? '#ffc23a' : '#ffffff';
        const size = 13 - i * 1.5;
        c.fillRect(mix(x0, x, t) + Math.sin(t * 5 + i) * 12 - size / 2, mix(y0, y, t) - size / 2, size, size);
      }
      return;
    }
    const late = portion(k, 0.28, 1);
    drawShockwave(c, x, y, 90, Math.min(1, late * 2), '#ffffff');
    // цифра поверх блоков: крупнее и светлее, чем у других
    c.save();
    c.translate(x, up > 0.5 ? FIELD.y + 90 : FIELD.y + FIELD.height - 40);
    c.scale(DAMAGE_SCALE, DAMAGE_SCALE);
    drawDamage(c, 0, 0, points, late, '#ffe9a8');
    c.restore();
  }

  function drawPhase(c: Canvas, k: number) {
    c.save();
    c.fillStyle = `rgba(10, 4, 18, ${0.45 * pulse(Math.min(1, k * 1.2))})`;
    c.fillRect(0, 0, SIZE.width, SIZE.height);
    c.restore();
    if (k < 0.6) return;
    const late = portion(k, 0.6, 1);
    drawFlash(c, SIZE.width, SIZE.height, Math.min(1, late * 1.8), '#fff3c0');
    for (const pole of POLES)
      drawShockwave(c, ...headCenter(pole), 320, late, pole === 'top' ? '#ff6a5c' : '#5aa2ff');
  }
}

export const magnitudeView: LegendView<MagnitudeBattle> = {
  size: SIZE,
  board: { x: FIELD.x, y: FIELD.y, cell: CELL },
  accent: ACCENT,
  moves: MAGNITUDE_MOVES,
  createScene,
};
