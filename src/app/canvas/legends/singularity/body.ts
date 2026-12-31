/** Сингулярность: собирает тело из частей на мелком холсте, по одной позе на кадр */
import { type Direction, quarterOf, vectorOf } from '../../../../domain/arena/direction';
import type { Point } from '../../../../domain/types';
import { createDisc, drawDisc } from '../effects/disc';
import { type EyeColors, paintEye } from '../effects/eye';
import { type PixelLayer, createSpriteStore, pixelSprite } from '../effects/pixel-layer';
import {
  type CubeShape,
  HORIZON_PAD,
  MAW_HEIGHT,
  cubeSprite,
  horizonSprite,
  mawSprite,
  shardSprites,
} from './body-sprites';
import { MIDDLE, STAGES, type StageLook, blend } from './looks';
import type { Brush } from '../../pixi/brush';
import { markRepainted } from '../../pixi/repaint';

type Canvas = Brush;

export interface EyePose {
  open: number; // 0 закрыт, 1 как обычно, до 1.3 распахнут
  gaze: Point;
  pupil: number; // во сколько раз шире обычного
  tilt: number;
}

// Всё в пикселях мелкого холста
export interface BodyPose extends CubeShape {
  scatter: number | null; // осколки отошли на столько; null: куб целый
  shardTurn: number;
  fallen: number; // сколько осколков уже упало в дыру, 0…1
  sway: number; // время покачивания осколков, мс
  hole: number; // дыра за осколками, 0…1
  disc: number; // яркость диска
  discSpin: number;
  horizon: number; // яркость кольца света; 0: последней стадии ещё нет
  flow: number; // кадр течения света
  eye: EyePose;
  eyeStage: number; // может быть дробным во время перехода
  maw: { dir: Direction; open: number } | null;
  peek: { dir: Direction; at: number; open: number } | null; // глазок на грани; at: пиксели от её начала
}

const eyes = createSpriteStore(320);
const EYE_BOX = 56;
let disc: HTMLCanvasElement | null = null;
const DISC_TILT = -0.42,
  DISC_FLAT = 0.3;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

function eyeSprite(stage: number, { open, gaze, pupil, tilt }: EyePose) {
  const from = Math.min(STAGES.length - 1, Math.floor(stage)),
    to = Math.min(STAGES.length - 1, from + 1),
    k = stage - from,
    [a, b] = [STAGES[from].eye, STAGES[to].eye],
    look = STAGES[k > 0.5 ? to : from],
    size = {
      width: Math.round(lerp(a.width, b.width, k)),
      height: Math.round(lerp(a.height, b.height, k)),
      iris: Math.round(lerp(a.iris, b.iris, k)),
    };
  const isHorizon = look === STAGES.at(-1);
  // шаги, которые глаз ещё отличает: иначе каждый кадр был бы новой картинкой
  const snapped = {
    open: Math.round(open * 14) / 14,
    // дыра смотрит еле заметно: радужка у неё во весь глаз
    gaze: gaze.map(v => Math.round(v * (isHorizon ? 0.45 : 1) * 6) / 6) as Point,
    pupil: [
      Math.round(lerp(a.pupil[0], b.pupil[0], k) * pupil * 2) / 2,
      Math.round(lerp(a.pupil[1], b.pupil[1], k) * Math.min(1.15, 0.6 + pupil * 0.4)),
    ] as Point,
    tilt: Math.round(tilt * 10) / 10,
  };
  const key = [
    size.width,
    size.height,
    size.iris,
    snapped.open,
    snapped.gaze,
    snapped.pupil,
    snapped.tilt,
    look.light,
  ];
  return eyes.get(key.join(), () =>
    pixelSprite(EYE_BOX, EYE_BOX, p =>
      paintEye(p, { x: EYE_BOX / 2, y: EYE_BOX / 2, ...size, ...snapped }, eyeColors(look)),
    ),
  );
}

// В последней стадии глаз это сама дыра: белка нет, зрачок светится
const eyeColors = (look: StageLook): EyeColors =>
  look === STAGES.at(-1)
    ? {
        white: '#000000',
        iris: '#0b1c2b',
        fleck: '#2d6488',
        glow: '#05090f',
        ring: '#8fd8ff',
        spark: '#ffffff',
        pupil: '#fff4dc',
        lid: '#000000',
      }
    : {
        white: blend(look.light, '#050208', 0.78),
        iris: look.light,
        fleck: blend(look.light, look.hot, 0.45),
        glow: look.hot,
        ring: blend(look.light, '#050208', 0.35),
        spark: '#ffffff',
        pupil: '#08030c',
        lid: look.light,
      };

// глазок уязвимой клетки: маленький, поэтому без радужки
function peekSprite(stage: number, open: number) {
  const lids = Math.max(0, Math.round(open * 4)),
    { light } = STAGES[stage];
  return eyes.get(`peek${stage}${lids}`, () =>
    pixelSprite(12, 10, p => {
      if (!lids) {
        p.line(2, 5, 9, 5, light);
        return;
      }
      p.oval(5.5, 4.5, 4.6, lids, light);
      p.oval(5.5, 4.5, 3.6, lids - 1, '#ffffff');
      p.rect(5, 5 - lids, 6, 4 + lids, '#120c16');
    }),
  );
}

// нарисовать так, будто грань верхняя, а повернуть куда нужно
function onFace(c: Canvas, dir: Direction, draw: () => void) {
  c.save();
  c.translate(MIDDLE, MIDDLE);
  c.rotate((quarterOf(dir) * Math.PI) / 2);
  draw();
  c.restore();
}

function drawShards(c: Canvas, pose: BodyPose) {
  const { size, scatter, shardTurn, fallen, sway } = pose,
    shards = shardSprites(size),
    count = shards.length;
  shards.forEach(({ canvas, x, y }, i) => {
    const middle = size / 2,
      own = Math.min(1, Math.max(0, fallen * 1.8 - (((i * 5) % count) / count) * 0.8)),
      way = Math.atan2(y - middle, x - middle),
      drift = Math.sin(sway / 900 + i * 1.9) * 1.1,
      left = 1 - own * own,
      out = (Math.hypot(x - middle, y - middle) + scatter! + drift) * left,
      turned = way + shardTurn + own * 2.6;
    if (own >= 1) return;
    c.save();
    c.translate(Math.round(MIDDLE + Math.cos(turned) * out), Math.round(MIDDLE + Math.sin(turned) * out));
    c.rotate(shardTurn + Math.sin(sway / 1300 + i * 2.3) * 0.05 + own * 4);
    c.scale(0.25 + 0.75 * left, 0.25 + 0.75 * left);
    c.drawImage(canvas, -Math.round(x), -Math.round(y));
    c.restore();
  });
}

function drawHole(c: Canvas, radius: number, stage: number) {
  if (radius < 1) return;
  const { light, hot } = STAGES[stage];
  const r = Math.round(radius);
  const sprite = eyes.get(`hole${r}${stage}`, () =>
    pixelSprite(r * 2 + 4, r * 2 + 4, p => {
      const middle = r + 1.5;
      p.oval(middle, middle, r + 1, r + 1, light);
      p.oval(middle, middle, r, r, hot);
      p.oval(middle, middle, r - 1, r - 1, '#000000');
    }),
  );
  c.drawImage(sprite, Math.round(MIDDLE - r - 2), Math.round(MIDDLE - r - 2));
}

// inside: частицы вокруг тела или в его провале, между телом и глазом
export function drawBody({ canvas, c, clear }: PixelLayer, pose: BodyPose, inside: (c: Canvas) => void) {
  const { stage, size, eye, eyeStage, maw, peek } = pose,
    corner = Math.round(MIDDLE - size / 2);
  clear();
  disc ??= createDisc({ colors: ['#fff6e0', '#ffd08a', '#ffa94a', '#e8684f', '#b03a6a', '#5a2050'] });
  const ring = {
    x: MIDDLE,
    y: MIDDLE,
    radius: 58,
    flat: DISC_FLAT,
    tilt: DISC_TILT + pose.shardTurn,
    spin: pose.discSpin,
    alpha: pose.disc,
  };
  drawDisc(c, disc, { ...ring, part: 'back' });
  if (pose.horizon > 0) {
    const from = corner - HORIZON_PAD;
    c.drawImage(horizonSprite(size, pose.flow, pose.horizon), from, from);
  } else {
    if (pose.hole > 0) drawHole(c, (size * 0.36 - 1) * pose.hole, stage);
    if (pose.scatter === null) c.drawImage(cubeSprite(pose), corner, corner);
  }
  if (pose.scatter !== null) drawShards(c, pose);
  inside(c);
  if (maw && maw.open > 0) {
    const sprite = mawSprite(size, maw.open, stage);
    onFace(c, maw.dir, () => c.drawImage(sprite, -size / 2, -size / 2, size, MAW_HEIGHT));
  }
  if (eye.open > -1) {
    const sprite = eyeSprite(eyeStage, eye);
    const [sx, sy] = pose.shift;
    const follow = pose.scatter === null && pose.horizon <= 0 ? 1 : 0;
    c.drawImage(sprite, MIDDLE - EYE_BOX / 2 + sx * follow, MIDDLE - EYE_BOX / 2 + sy * follow);
  }
  drawDisc(c, disc, { ...ring, part: 'front' });
  if (peek) {
    const sprite = peekSprite(stage, peek.open);
    // у нижней и правой грани начало после поворота оказывается с другого конца
    const at = peek.dir === 'up' || peek.dir === 'right' ? size - peek.at : peek.at;
    onFace(c, peek.dir, () => c.drawImage(sprite, Math.round(-size / 2 + at - 6), -size / 2 - 1));
  }
  markRepainted(canvas);
}

// на сколько точек холста вынести позу целиком: отдача от удара в грань
export const knock = (dir: Direction, power: number): Point => {
  const [x, y] = vectorOf(dir);
  return [x * power, y * power];
};
