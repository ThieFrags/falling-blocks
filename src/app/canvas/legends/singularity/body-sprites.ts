/** Сингулярность: части куба по пикселям. Что где стоит и как движется, решает body */
import { DIRECTIONS, type Direction } from '../../../../domain/arena/direction';
import { createCracks, paintCracks } from '../effects/cracks';
import { createSpriteStore, cutSprite, pixelSprite } from '../effects/pixel-layer';
import type { PixelPainter } from '../../sprites/pixels';
import { CELL_PIXELS, type StageLook, STAGES, blend } from './looks';

const store = createSpriteStore(260);
const INSET = 8; // ширина скоса
const VOID = '#020106';

export interface CubeShape {
  stage: number;
  size: number;
  shift: [number, number]; // куда повёрнута передняя плита
  inset: number; // вдох: плита глубже
  crack: number; // насколько выросли трещины
  gape: number; // насколько куб раскрылся, 0…1
  dents: Partial<Record<Direction, number>>; // вмятины на гранях, в пикселях
}

// Четырёхконечный провал: лепестки остаются по углам, лучи доходят до граней
const STAR = 0.66; // чем меньше, тем тоньше лучи
const isGaping = (dx: number, dy: number, reach: number) =>
  reach > 0 && Math.abs(dx) ** STAR + Math.abs(dy) ** STAR < reach ** STAR;

function paintBevels(p: PixelPainter, look: StageLook, { size, shift, inset, dents }: CubeShape) {
  const last = size - 1,
    x0 = inset + shift[0],
    y0 = inset + shift[1],
    x1 = last - inset + shift[0],
    y1 = last - inset + shift[1],
    [near, far] = [size * 0.22, size * 0.78],
    dent = (dir: Direction) => dents[dir] ?? 0;
  // внешний край с вмятиной → внутренний край у плиты
  p.poly(
    [
      [0, 0],
      [near, dent('down')],
      [far, dent('down')],
      [last, 0],
      [x1, y0],
      [x0, y0],
    ],
    look.bevels.down,
  );
  p.poly(
    [
      [0, last],
      [near, last - dent('up')],
      [far, last - dent('up')],
      [last, last],
      [x1, y1],
      [x0, y1],
    ],
    look.bevels.up,
  );
  p.poly(
    [
      [0, 0],
      [dent('right'), near],
      [dent('right'), far],
      [0, last],
      [x0, y1],
      [x0, y0],
    ],
    look.bevels.right,
  );
  p.poly(
    [
      [last, 0],
      [last - dent('left'), near],
      [last - dent('left'), far],
      [last, last],
      [x1, y1],
      [x1, y0],
    ],
    look.bevels.left,
  );
  // засечки по клеткам у внешнего края: видно, где кончается каждая
  for (let at = CELL_PIXELS; at < size; at += CELL_PIXELS)
    for (const dir of DIRECTIONS) {
      const seam = blend(look.bevels[dir], '#000000', 0.5),
        [from, to] = [1 + dent(dir), 4 + dent(dir)];
      if (dir === 'down') p.line(at, from, at, to, seam);
      if (dir === 'up') p.line(at, last - from, at, last - to, seam);
      if (dir === 'right') p.line(from, at, to, at, seam);
      if (dir === 'left') p.line(last - from, at, last - to, at, seam);
    }
  // рёбра от углов к плите
  const rib = blend(look.edge, look.plate, 0.35);
  p.line(0, 0, x0, y0, look.edge);
  p.line(last, 0, x1, y0, rib);
  p.line(0, last, x0, y1, rib);
  p.line(last, last, x1, y1, blend(rib, '#000000', 0.4));
  return { x0, y0, x1, y1 };
}

function paintPlate(p: PixelPainter, look: StageLook, x0: number, y0: number, x1: number, y1: number) {
  p.rect(x0, y0, x1, y1, look.plate);
  // свет падает слева сверху: плита выпуклая, а не яма
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const shine = 1 - (x - x0 + (y - y0) * 1.4) / ((x1 - x0) * 1.15),
        step = Math.floor(shine * 4 + ((x + y) % 2) * 0.5);
      if (step > 0) p.dot(x, y, blend(look.plate, look.bevels.down, step * 0.13));
    }
  const relief = blend(look.plate, look.bevels.down, 0.4),
    low = blend(look.plate, '#000000', 0.5);
  p.line(x0, y0, x1, y0, look.edge);
  p.line(x0, y0, x0, y1, blend(look.edge, look.plate, 0.35));
  p.line(x0, y1, x1, y1, blend(look.edge, look.plate, 0.7));
  p.line(x1, y0, x1, y1, blend(look.edge, look.plate, 0.6));
  // вырезанный узор: уголки, засечки и ступеньки, как на печати
  for (const [sx, sy, cx, cy] of [
    [1, 1, x0, y0],
    [-1, 1, x1, y0],
    [1, -1, x0, y1],
    [-1, -1, x1, y1],
  ]) {
    const at = (a: number, b: number, c: number, d: number, color: string) =>
      p.line(cx + a * sx, cy + b * sy, cx + c * sx, cy + d * sy, color);
    at(4, 4, 13, 4, relief);
    at(4, 4, 4, 13, relief);
    at(5, 5, 13, 5, low);
    at(5, 5, 5, 13, low);
    at(8, 8, 11, 8, relief);
    at(8, 8, 8, 11, relief);
    at(16, 4, 17, 4, relief);
    at(4, 16, 4, 17, relief);
    p.dot(cx + 2 * sx, cy + 2 * sy, look.edge);
  }
}

// сколы: у треснувшего куба углы и края уже не целые
const CHIPS = [
  [0, 0, 6, 3],
  [0, 3, 3, 3],
  [1, 0.42, 3, 7],
  [0.63, 1, 8, 2],
  [1, 1, 4, 4],
  [0.2, 0, 4, 2],
];
function paintChips(p: PixelPainter, size: number, share: number) {
  for (const [kx, ky, w, h] of CHIPS.slice(0, Math.round(CHIPS.length * share))) {
    const x = Math.min(size - w, Math.round(kx * size)),
      y = Math.min(size - h, Math.round(ky * size));
    p.rect(x, y, x + w - 1, y + h - 1, VOID);
  }
}

const cracksOf = (size: number) =>
  createCracks(19, { from: [size / 2, size / 2], count: 7, length: size * 0.56, branch: 0.55 });

function paintCube(p: PixelPainter, shape: CubeShape) {
  const { size, stage, crack, gape } = shape,
    look = STAGES[stage],
    { x0, y0, x1, y1 } = paintBevels(p, look, shape);
  paintPlate(p, look, x0, y0, x1, y1);
  if (crack > 0) {
    paintCracks(p, cracksOf(size), crack, { glow: blend(look.light, look.plate, 0.35), hot: look.hot });
    paintChips(p, size, crack);
  }
  const last = size - 1;
  p.line(0, 0, last, 0, look.edge);
  p.line(0, 0, 0, last, look.edge);
  p.line(0, last, last, last, blend(look.edge, '#000000', 0.45));
  p.line(last, 0, last, last, blend(look.edge, '#000000', 0.35));
  if (gape <= 0) return;
  const middle = last / 2,
    reach = middle * 1.12 * gape;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [dx, dy] = [x - middle, y - middle];
      if (isGaping(dx, dy, reach)) p.dot(x, y, '#000000');
      else if (isGaping(dx, dy, reach * 1.1)) p.dot(x, y, look.hot);
      else if (isGaping(dx, dy, reach * 1.24)) p.dot(x, y, look.light);
      else if (isGaping(dx, dy - 2, reach * 1.42)) p.dot(x, y, blend(look.light, look.plate, 0.65));
    }
}

export function cubeSprite(shape: CubeShape) {
  const crack = Math.round(shape.crack * 14) / 14,
    gape = Math.round(shape.gape * 26) / 26,
    { stage, size, shift, inset, dents } = shape,
    key = ['cube', stage, size, shift, inset, crack, gape, DIRECTIONS.map(d => dents[d] ?? 0)].join();
  return store.get(key, () => pixelSprite(size, size, p => paintCube(p, { ...shape, crack, gape })));
}

// ---------- осколки четвёртой стадии ----------
// угловые куски и по два на каждую грань: по порядку вокруг центра
const SHARD_COUNT = 12;
function shardOf(size: number, x: number, y: number) {
  const middle = (size - 1) / 2,
    [dx, dy] = [x - middle, y - middle],
    far = Math.hypot(dx, dy);
  if (far < size * 0.36 + Math.sin(x * 1.7 + y) * 0.8) return -1;
  const turn =
      ((((Math.atan2(dy, dx) / (Math.PI * 2)) * SHARD_COUNT + SHARD_COUNT + 0.5) % SHARD_COUNT) +
        SHARD_COUNT) %
      SHARD_COUNT,
    seam = turn % 1,
    // шов неровный, шириной около двух пикселей
    gap = 0.055 + Math.sin(far * 0.9 + Math.floor(turn) * 2) * 0.03;
  return seam < gap || seam > 1 - gap ? -1 : Math.floor(turn);
}

const shardSets = new Map<number, ReturnType<typeof cutSprite>>();
export function shardSprites(size: number) {
  let shards = shardSets.get(size);
  if (shards) return shards;
  const look = STAGES[3];
  const whole = pixelSprite(size, size, p => {
    paintCube(p, { stage: 3, size, shift: [0, 0], inset: INSET, crack: 0, gape: 0, dents: {} });
    // разлом светится: кромка куска со стороны дыры и вдоль швов
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        if (shardOf(size, x, y) < 0) continue;
        const middle = (size - 1) / 2,
          way = Math.hypot(x - middle, y - middle) || 1,
          inward = shardOf(
            size,
            Math.round(x - ((x - middle) / way) * 2),
            Math.round(y - ((y - middle) / way) * 2),
          );
        if (inward < 0) p.dot(x, y, look.hot);
        else if (
          [
            shardOf(size, x + 1, y),
            shardOf(size, x, y + 1),
            shardOf(size, x - 1, y),
            shardOf(size, x, y - 1),
          ].includes(-1)
        )
          p.dot(x, y, look.edge);
      }
  });
  shards = cutSprite(whole, SHARD_COUNT, (x, y) => shardOf(size, x, y));
  shardSets.set(size, shards);
  return shards;
}

// ---------- пятая стадия: дыра, которая помнит, что была кубом ----------
const FLOW_FRAMES = 24;
export const HORIZON_PAD = 6; // свет выходит за тело
const RING = ['#4a2038', '#e0643c', '#ffc27a', '#fff4dc', '#ffffff', '#d8f2ff', '#8fd8ff', '#3f7fb0'];

// расстояние до скруглённого квадрата: 1 на его крае
const squareness = (dx: number, dy: number, half: number) => ((dx / half) ** 6 + (dy / half) ** 6) ** (1 / 6);

export function horizonSprite(size: number, frame: number, light: number) {
  const flow = ((Math.floor(frame) % FLOW_FRAMES) + FLOW_FRAMES) % FLOW_FRAMES,
    bright = Math.round(light * 6),
    whole = size + HORIZON_PAD * 2;
  return store.get(['horizon', size, flow, bright].join(), () =>
    pixelSprite(whole, whole, p => {
      const middle = (whole - 1) / 2,
        half = size / 2;
      for (let y = 0; y < whole; y++)
        for (let x = 0; x < whole; x++) {
          const [dx, dy] = [x - middle, y - middle],
            far = squareness(dx, dy, half);
          if (far > 1.12) continue;
          const angle = Math.atan2(dy, dx),
            turn = (flow / FLOW_FRAMES) * Math.PI * 2,
            // сгустки света бегут по кольцу: три больших и пять мелких
            wave = Math.sin(angle * 3 - turn * 1) * 0.5 + Math.sin(angle * 5 - turn * 2 + 1) * 0.3,
            depth = (far - 0.84 + wave * 0.03) / 0.22,
            shade = Math.floor(depth * RING.length);
          if (shade < 0) p.dot(x, y, '#000000');
          else if (shade < RING.length && bright > 0) {
            const color = RING[shade];
            if (far > 1.02 && (x + y + flow) % 2) continue; // снаружи свет редеет
            p.dot(x, y, blend('#000000', color, Math.min(1, (bright / 6) * (0.92 + wave * 0.3))));
          } else if (far <= 1) p.dot(x, y, '#000000');
        }
    }),
  );
}

// ---------- пасть и глазок на грани: рисуем для верхней, остальные поворачивает body ----------
export const MAW_HEIGHT = 20;
export function mawSprite(size: number, open: number, stage: number) {
  const wide = Math.round(open * 10) / 10,
    look = STAGES[stage];
  return store.get(['maw', size, wide, stage].join(), () =>
    pixelSprite(size, MAW_HEIGHT, p => {
      const middle = (size - 1) / 2,
        half = (size / 2 - 3) * (0.35 + 0.65 * wide),
        deep = 3 + 13 * wide;
      for (let x = Math.ceil(middle - half); x <= middle + half; x++) {
        const across = Math.abs(x - middle) / half,
          low = deep * Math.sqrt(1 - across * across);
        for (let y = 0; y <= low; y++) {
          const near = low - y;
          p.dot(
            x,
            y,
            near < 1.3
              ? look.hot
              : near < 2.6
                ? look.light
                : y < 2
                  ? blend(look.light, '#000000', 0.72)
                  : '#000000',
          );
        }
        // зубы растут из губы внутрь
        const tooth = Math.abs(((x - middle + 100.5) % 7) - 3.5);
        const long = (3.4 - tooth) * 1.9 * wide;
        if (across < 0.86)
          for (let y = 0; y < long; y++)
            p.dot(x, low - 1 - y, y > long - 2 ? look.hot : blend(look.hot, look.light, 0.45));
      }
    }),
  );
}
