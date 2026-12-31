/** Хранитель времени: сова собирается из деталей в нужной позе */
import { mix } from '../motion';
import { BRASS, DIAL, GHOST, GLOW, PERCH_Y, PX, TEAL } from './keeper-layout';
import {
  BLADE,
  BOB,
  BODY,
  CLAW,
  FOLDED,
  GEAR,
  HEAD,
  type Mood,
  PERCH,
  SPIRIT,
  WEIGHT,
  bladeSprite,
  bobSprite,
  bodySprite,
  clawSprite,
  foldedWing,
  gearSprite,
  headSprite,
  perchSprite,
  shoulderSprite,
  spiritSprite,
  weightSprite,
} from './keeper-sprites';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

export interface OwlPose {
  clock: number; // мс на её часах: во второй фазе идут назад, на поражении стоят
  isOpen: boolean; // корпус раскрыт
  unfold: number; // 0 крылья сложены, 1 подняты стрелками
  wing: number; // насколько сложенные крылья отведены взмахом, 0…1
  headY: number; // точек вниз
  tilt: number; // радианы
  spin: number; // оборотов головы вокруг шеи
  lid: number; // 0 глаз открыт, 1 закрыт
  mood: Mood;
  squash: number; // 0…1 присела
  swing: number; // радианы, маятник
  fallen: number; // 0…1 сломана: голова на груди, маятник отвалился
}

const EYE_UNITS = 10;

export function put(
  c: Canvas,
  image: HTMLCanvasElement,
  x: number,
  y: number,
  {
    ax = image.width / 2,
    ay = image.height / 2,
    size = PX,
    sx = 1,
    sy = 1,
    turn = 0,
    alpha = 1,
  }: Partial<Record<'ax' | 'ay' | 'size' | 'sx' | 'sy' | 'turn' | 'alpha', number>> = {},
) {
  c.save();
  c.imageSmoothingEnabled = false;
  c.globalAlpha *= alpha;
  c.translate(x, y);
  if (turn) c.rotate(turn);
  c.scale(size * sx, size * sy);
  c.drawImage(image, -ax, -ay);
  c.restore();
}

// стрелка вместо зрачка: квадратиками, в ту же сетку, что и спрайт
function pixelHand(c: Canvas, x: number, y: number, angle: number, length: number, color: string) {
  c.fillStyle = color;
  for (let r = 0; r <= length; r += 0.5) {
    const px = Math.round(Math.sin(angle) * r),
      py = Math.round(-Math.cos(angle) * r);
    c.fillRect(x + (px - 0.5) * PX, y + (py - 0.5) * PX, PX, PX);
  }
}

function drawHead(c: Canvas, pose: OwlPose) {
  const { isOpen, mood, clock } = pose,
    face = Math.cos(pose.spin * Math.PI * 2),
    isBack = face < 0,
    lid = Math.round(pose.lid * EYE_UNITS * 2),
    y = DIAL.y - DIAL.rim - (isOpen ? 78 : 66) + pose.headY + pose.fallen * 34;
  c.save();
  c.translate(DIAL.x, y);
  c.rotate(pose.tilt + pose.fallen * 0.22);
  // затылок уже лица: на ребре остаётся толщина головы
  c.scale(Math.max(0.42, Math.abs(face)), 1 - pose.squash * 0.1);
  put(c, headSprite(isOpen, lid, isBack ? 'back' : mood), 0, 0, { ax: HEAD.x, ay: HEAD.y });
  if (!isBack && (mood === 'calm' || mood === 'keen') && lid < EYE_UNITS * 1.5) {
    c.save();
    c.beginPath();
    c.rect(-HEAD.x * PX, (lid - EYE_UNITS) * PX, HEAD.w * PX, EYE_UNITS * 2 * PX);
    c.clip();
    const tick = Math.floor(clock / 1000) + Math.min(1, (((clock % 1000) + 1000) % 1000) / 120),
      ink = isOpen ? GHOST : TEAL.dark;
    for (const side of [-1, 1]) {
      const ex = side * HEAD.eye * PX;
      pixelHand(c, ex, 0, (tick * Math.PI) / 6, 7, ink);
      pixelHand(c, ex, 0, (tick * Math.PI) / 72 + side * 0.9, 4, ink);
      const r = mood === 'keen' ? 4 : 3;
      c.fillStyle = isOpen ? GLOW : TEAL.dark;
      c.fillRect(ex - (r - 0.5) * PX, -(r - 0.5) * PX, (r * 2 - 1) * PX, (r * 2 - 1) * PX);
      c.fillStyle = isOpen ? '#0b1620' : '#ffffff';
      c.fillRect(ex - 1.5 * PX, -1.5 * PX, PX, PX);
    }
    c.restore();
  }
  c.restore();
}

const BLADES: [x: number, length: number, turn: number][] = [
  [31, 0.82, 0.01],
  [37, 1, 0.04],
  [42, 0.86, 0.07],
  [46, 0.66, 0.1],
];

function drawBlades(c: Canvas, { unfold, clock, squash }: OwlPose) {
  if (unfold <= 0) return;
  for (const side of [-1, 1])
    BLADES.forEach(([x, length, turn], i) => {
      const sway = Math.sin(clock / 700 + i * 0.8) * 0.02 + squash * 0.1,
        grown = Math.min(1, Math.max(0, unfold * 1.6 - i * 0.15));
      put(c, bladeSprite(i === 1), DIAL.x + side * x * PX, DIAL.y - 62 + i * 12, {
        ax: BLADE.x,
        ay: BLADE.y,
        sx: side,
        sy: length * grown * 1.18,
        turn: side * (mix(1.9, turn, grown) + sway),
      });
    });
}

function drawUnder(c: Canvas, pose: OwlPose) {
  const { isOpen, clock, fallen } = pose;
  // гири на цепочках: одна поднимается, другая опускается
  const lift = isOpen ? Math.sin(clock / 900) * 16 : Math.sin(clock / 6000) * 14;
  for (const side of [-1, 1]) {
    const x = DIAL.x + side * 96,
      y = PERCH_Y + 58 + side * lift + (fallen ? fallen * fallen * 160 : 0);
    c.fillStyle = BRASS.dark;
    for (let link = PERCH_Y + 10; link < y - 30; link += 7) c.fillRect(x - 2, link, 3, 4);
    put(c, weightSprite(), x, y, { ay: WEIGHT.h / 2 });
  }
  put(c, bobSprite(isOpen), DIAL.x, PERCH_Y + 4 + (fallen ? fallen ** 2 * 260 : 0), {
    ax: BOB.x,
    ay: 0,
    size: PX * 0.84,
    turn: pose.swing + fallen * 0.8,
  });
}

// всё, что за циферблатом
export function drawOwlBack(c: Canvas, pose: OwlPose) {
  drawUnder(c, pose);
  drawBlades(c, pose);
  const breath = Math.sin(pose.clock / 1100) * 0.008 - pose.squash * 0.03;
  put(c, bodySprite(), DIAL.x, PERCH_Y + 2, { ax: BODY.w / 2, ay: BODY.h - 4, sy: 1 + breath });
  const folded = 1 - pose.unfold;
  if (pose.unfold > 0)
    for (const side of [-1, 1])
      put(c, shoulderSprite(), DIAL.x + side * 124, DIAL.y - 52, {
        sx: side,
        alpha: Math.min(1, pose.unfold * 2),
      });
  if (folded > 0)
    for (const side of [-1, 1])
      put(c, foldedWing(), DIAL.x + side * 113, DIAL.y - 62, {
        ax: FOLDED.x,
        ay: FOLDED.y,
        sx: -side,
        sy: folded,
        turn: -side * (0.06 + pose.wing * 0.5),
      });
}

// всё, что перед ним
export function drawOwlFront(c: Canvas, pose: OwlPose) {
  put(c, perchSprite(), DIAL.x, PERCH_Y, { ax: PERCH.w / 2, ay: 4 });
  for (const side of [-1, 1])
    put(c, clawSprite(), DIAL.x + side * 42, PERCH_Y + 2, { ax: CLAW.w / 2, ay: 6 });
  drawHead(c, pose);
}

// большие тёмные колёса за совой: башня, в которой она живёт
export function drawTower(c: Canvas, clock: number) {
  for (const [x, y, size, speed] of [
    [600, 96, 5.4, 1],
    [352, 226, 3.6, -1.5],
    [366, 578, 5, 1.1],
    [598, 560, 3.8, -1.45],
  ])
    put(c, gearSprite('dark'), x, y, { size, turn: (clock / 4200) * speed, alpha: 0.75 });
}

export function drawSpirit(c: Canvas, x: number, y: number, size: number, alpha: number, time: number) {
  put(c, spiritSprite(Math.floor(time / 220) % 2 === 0), x, y, { size, alpha, ay: SPIRIT.h });
}

export const GEAR_HALF = GEAR / 2;

export function lidOf(time: number, isOpen: boolean) {
  const blink = time % 4300;
  if (blink < 160) return Math.sin((blink / 160) * Math.PI);
  return isOpen ? 0 : 0.3; // пока спит вполглаза
}
