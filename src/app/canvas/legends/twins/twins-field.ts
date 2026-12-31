/** Близнецы: блоки, фигуры и то, что с ними происходит в анимациях */
import type { Point } from '../../../../domain/types';
import type { PlacedBlock } from '../../../../domain/arena/field';
import { type Flyer, flyerCells } from '../../../../domain/arena/flight';
import { fullLines } from '../../../../domain/arena/lines';
import { type Side, SIDES, halfOf, sideOfRow, topOf } from '../../../../domain/arena/mechanics/split-field';
import type { TwinsBattle } from '../../../../domain/mechanics/legends/twins/twins-battle';
import { type PoseOf, drawFlyer, drawPosedBlock } from '../arena-painter';
import {
  type Motions,
  easeIn,
  easeInOut,
  easeOut,
  mix,
  motionsOf,
  portion,
  progressOf,
  pulse,
} from '../motion';
import { CELL, WELL, inward } from './twins-layout';
import { beat } from './twins-marks';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

export interface Collapse {
  shift: Map<number, number>; // ряд поля → на сколько рядов дальше от края он был
}

// откуда съехали ряды половины после очистки; cleared: номера исчезнувших рядов поля
export function collapseOf(battle: TwinsBattle, side: Side, cleared: number[]): Collapse {
  const { field } = battle,
    top = topOf(field, side),
    { height } = halfOf(field, side),
    shift = new Map<number, number>();
  const order = Array.from({ length: height }, (_, i) => (side === 'up' ? top + i : top + height - 1 - i));
  order
    .filter(row => !cleared.includes(row))
    .forEach((old, i) => {
      if (old !== order[i]) shift.set(order[i], old - order[i]);
    });
  return { shift };
}

export function poseIn(motions: Motions, battle: TwinsBattle): PoseOf {
  const slides = SIDES.map(side => {
    const retract = motionsOf<number>(motions, `retract-${side}`)[0], // только на «Облике»: data рядов уходит за край
      pushed = progressOf(motions, `pushed-${side}`),
      collapse = motionsOf<Collapse>(motions, `collapse-${side}`)[0];
    // новый ряд выталкивает остальные, и постройка чуть пролетает своё место
    const slide =
      pushed === null
        ? retract
          ? -easeInOut(retract.t / retract.ms) * retract.data
          : 0
        : easeOut(portion(pushed, 0, 0.3)) - 1 + pulse(portion(pushed, 0.25, 0.7)) * 0.16;
    const squeeze = pushed === null ? 1 : 1 - pulse(portion(pushed, 0, 0.5)) * 0.14;
    return { side, isHidden: isCrumbling(motions, side), slide, squeeze, collapse };
  });
  return (_, y) => {
    const { side, isHidden, slide, squeeze, collapse } = slides[sideOfRow(battle.field, y) === 'up' ? 0 : 1];
    if (isHidden) return { alpha: 0 };
    const fall = collapse ? (collapse.data.shift.get(y) ?? 0) * (1 - easeIn(collapse.t / collapse.ms)) : 0,
      dy = slide * inward(side) + fall;
    return dy || squeeze !== 1 ? { dy, scaleY: squeeze } : null;
  };
}

const isCrumbling = (motions: Motions, side: Side) =>
  motionsOf<PlacedBlock[]>(motions, 'crumble').some(({ data }) =>
    data.some(({ y }) => (y < WELL.height / CELL / 2 ? 'up' : 'down') === side),
  );

// собранные ряды горят, пока логика не уберёт их
export function drawReadyRows(c: Canvas, battle: TwinsBattle, time: number) {
  // первая из пары уже легла: её ряды тлеют и ждут вторую
  const [base, swing] = battle.steps.length ? [0.55, 0.35] : [0.22, 0.12];
  for (const side of SIDES)
    for (const line of fullLines(halfOf(battle.field, side))) {
      c.fillStyle = `rgb(255 246 214 / ${base + swing * beat(time, battle.steps.length ? 0.04 : 0.01)})`;
      c.fillRect(0, (topOf(battle.field, side) + line) * CELL, WELL.width, CELL);
    }
}

// блоки, которых на поле уже нет
export function drawGoneBlocks(c: Canvas, motions: Motions) {
  for (const { data, t, ms } of motionsOf<PlacedBlock[]>(motions, 'cleared')) {
    const k = t / ms;
    for (const { x, y, look } of data) {
      const own = portion(k, Math.abs(x - 4.5) * 0.06, 0.55 + Math.abs(x - 4.5) * 0.09); // от середины к краям
      drawPosedBlock(c, x, y, look, CELL, { scaleX: 1 - own, scaleY: 1 + own * 0.3, alpha: 1 - own });
      c.fillStyle = `rgb(255 255 255 / ${0.7 * (1 - own)})`;
      c.fillRect((x + own / 2) * CELL, y * CELL, CELL * (1 - own), CELL);
    }
  }
  // постройка побеждённого глаза осыпается к его краю
  const gone = ['crumble', 'shed'].flatMap(id => motionsOf<PlacedBlock[]>(motions, id));
  for (const { data, t, ms } of gone)
    for (const { x, y, look } of data) {
      const side = y < WELL.height / CELL / 2 ? 'up' : 'down',
        depth = side === 'up' ? y : WELL.height / CELL - 1 - y,
        own = portion(t / ms, 0.1 + depth * 0.03 + ((x * 7 + y * 3) % 5) * 0.03, 0.75 + depth * 0.02);
      drawPosedBlock(c, x, y, look, CELL, {
        dy: -inward(side) * easeIn(own) * (depth + 2),
        turn: own * (((x * 5 + y) % 7) - 3) * 0.5,
        scaleX: 1 - own * 0.4,
        scaleY: 1 - own * 0.4,
        alpha: 1 - portion(own, 0.7, 1),
      });
    }
}

export interface Shown {
  flyer: Flyer;
  side: Side | null; // чья половина у этой фигуры; null, пока ждёт в центре
}

// Фигуры в полёте: у пары раздвоение, у запрещённого сдвига толчок в помеху
export function drawFlyers(c: Canvas, motions: Motions, shown: Shown[]) {
  const split = progressOf(motions, 'split'),
    blocked = motionsOf<{ step: number }>(motions, 'blocked')[0],
    flight = motionsOf<Point>(motions, 'flight')[0];
  for (const { flyer, side } of shown) {
    const dx = blocked ? blocked.data.step * pulse(blocked.t / blocked.ms) * 0.2 : 0;
    let [dy, scaleX, scaleY] = [0, 1, 1];
    if (split !== null && side) {
      // обе половинки выходят из одного места у середины
      const k = easeInOut(portion(split, 0.2, 0.85));
      dy = -inward(side) * -1 * (1 - k) * 1.5;
      scaleX = 1 + pulse(portion(split, 0, 0.4)) * 0.12;
      scaleY = mix(0.72, 1, k) + pulse(portion(split, 0.5, 1)) * 0.12;
    }
    if (flight) dy += flightOffset(flight.t / flight.ms, flight.data);
    drawFlyer(c, flyer, CELL, () => ({ dx, dy, scaleX, scaleY }));
  }
  if (split !== null) drawSplitSeam(c, shown, split);
  if (blocked) drawBond(c, shown, blocked.t / blocked.ms);
}

// пример на «Облике»: сначала к верхнему глазу, потом к нижнему; data: сколько рядов туда и туда
export const flightOffset = (k: number, [toUp, toDown]: Point) =>
  k < 0.5
    ? -toUp * (easeIn(portion(k, 0.12, 0.36)) - portion(k, 0.46, 0.5))
    : toDown * (easeIn(portion(k, 0.6, 0.84)) - portion(k, 0.96, 1));

// между половинками тянутся нити и рвутся
function drawSplitSeam(c: Canvas, shown: Shown[], k: number) {
  const middle = WELL.height / 2,
    xs = shown.flatMap(({ flyer }) => flyerCells(flyer).map(([x]) => x));
  c.save();
  c.fillStyle = '#fff3d6';
  c.globalAlpha = 1 - easeIn(k);
  const reach = CELL * (0.3 + 1.6 * easeOut(k));
  for (let x = Math.min(...xs) * CELL + 6; x < (Math.max(...xs) + 1) * CELL; x += 12)
    c.fillRect(x, middle - reach / 2, Math.max(1, 5 * (1 - k)), reach);
  c.fillRect(WELL.width / 2 - WELL.width * 0.5 * easeOut(k), middle - 2, WELL.width * easeOut(k), 4);
  c.restore();
}

// Фигуры сцеплены: помеха одной дёргает обеих
function drawBond(c: Canvas, shown: Shown[], k: number) {
  if (shown.length < 2) return;
  const [a, b] = shown.map(({ flyer }) => {
    const cells = flyerCells(flyer);
    return {
      x: (cells.reduce((sum, [x]) => sum + x, 0) / cells.length + 0.5) * CELL,
      y: (cells.reduce((sum, [, y]) => sum + y, 0) / cells.length + 0.5) * CELL,
    };
  });
  c.save();
  c.globalAlpha = 1 - easeIn(k);
  c.fillStyle = '#ff5d6c';
  const count = 14;
  for (let i = 0; i <= count; i++) {
    const s = i / count;
    c.fillRect(mix(a.x, b.x, s) + Math.sin(s * 14 + k * 20) * 6 * (1 - k) - 3, mix(a.y, b.y, s) - 3, 6, 6);
  }
  c.restore();
}

export interface Trail {
  from: Flyer;
  to: Flyer;
}
export function drawTrails(c: Canvas, motions: Motions) {
  for (const { data, t, ms } of motionsOf<Trail>(motions, 'trail')) {
    const k = t / ms,
      ends = new Map(flyerCells(data.to).map(([x, y]) => [x, y]));
    c.save();
    c.globalAlpha = 0.4 * (1 - k);
    c.fillStyle = data.to.look;
    for (const [x, y] of flyerCells(data.from)) {
      const end = ends.get(x) ?? y;
      c.fillRect((x + 0.1) * CELL, Math.min(y, end) * CELL, CELL * 0.8, Math.abs(end - y) * CELL);
    }
    c.restore();
  }
}
