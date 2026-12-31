/** псевдо-3D: модель в кадры вращения */
import type { ThrowKind } from '../../../domain/types';
import type { Model } from './models';
import { el } from '../../common/dom';
import { MODELS } from './models';
import type { Brush } from '../pixi/brush';

// Псевдо-3D предметы: модель собирается из маленьких кубиков, поворачивается и заранее
// рисуется в SPIN_FRAMES пиксельных кадров, как спрайты в старых автоматах.
export const SPIN_FRAMES = 24,
  SPRITE_SIZE = 44;
export const spinCache: Partial<Record<ThrowKind, HTMLCanvasElement[]>> = {};

// место, направление поверхности и цвет
type Voxel = [x: number, y: number, z: number, nx: number, ny: number, nz: number, color: number[]];

// видимые кубики модели: положение, цвет и куда смотрит поверхность
export function voxelSurface(model: Model, n = 29) {
  const at = (i: number) => ((i + 0.5) / n) * 2.4 - 1.2,
    cells = new Map<number, [x: number, y: number, z: number, color: string]>(),
    key = (x: number, y: number, z: number) => (x * 64 + y) * 64 + z;
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++)
      for (let z = 0; z < n; z++) {
        const color = model(at(x), at(y), at(z));
        if (color) cells.set(key(x, y, z), [x, y, z, color]);
      }
  const surface: Voxel[] = [];
  for (const [x, y, z, color] of cells.values()) {
    const full = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ].every(([a, b, c]) => cells.has(key(x + a, y + b, z + c)));
    if (full) continue;
    let nx = 0,
      ny = 0,
      nz = 0;
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++)
        for (let c = -2; c <= 2; c++)
          if (!cells.has(key(x + a, y + b, z + c))) {
            nx += a;
            ny += b;
            nz += c;
          }
    const len = Math.hypot(nx, ny, nz) || 1;
    surface.push([
      at(x),
      at(y),
      at(z),
      nx / len,
      ny / len,
      nz / len,
      color
        .slice(1)
        .match(/../g)!
        .map(v => parseInt(v, 16)),
    ]);
  }
  return surface;
}

// поворот вокруг наклонной оси: за оборот видны все стороны
export function spinMatrix(angle: number) {
  const [x, y, z] = [0.42, 0.83, 0.36],
    c = Math.cos(angle),
    s = Math.sin(angle),
    k = 1 - c;
  return [
    [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
  ];
}

export function renderSpin(surface: Voxel[], angle: number) {
  const S = SPRITE_SIZE,
    m = spinMatrix(angle),
    depth = new Float32Array(S * S).fill(-9),
    pixels = new Uint8ClampedArray(S * S * 4);
  const turn = (x: number, y: number, z: number) => m.map(r => r[0] * x + r[1] * y + r[2] * z);
  for (const [px, py, pz, ax, ay, az, rgb_] of surface) {
    const [x, y, z] = turn(px, py, pz),
      [nx, ny, nz] = turn(ax, ay, az);
    // свет сверху слева, четыре ступени яркости
    const lit = nx * -0.45 + ny * 0.7 + nz * 0.55,
      shade = lit > 0.72 ? 1.28 : lit > 0.3 ? 1 : lit > -0.1 ? 0.74 : 0.52;
    const sx = Math.round(S / 2 + x * 16.5),
      sy = Math.round(S / 2 - y * 16.5);
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < 2; b++) {
        const i = (sy + b) * S + sx + a;
        if (z <= depth[i]) continue;
        depth[i] = z;
        for (let k = 0; k < 3; k++) pixels[i * 4 + k] = rgb_[k] * shade + (shade > 1 ? 14 : 0);
        pixels[i * 4 + 3] = 255;
      }
  }
  const canvas = el('canvas');
  canvas.width = canvas.height = S;
  const c = canvas.getContext('2d')!;
  // контур: тот же силуэт со сдвигом на пиксель
  c.putImageData(new ImageData(pixels, S, S), 0, 0);
  const shape = el('canvas');
  shape.width = shape.height = S;
  const g = shape.getContext('2d')!;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    g.drawImage(canvas, dx, dy);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#120c16';
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'source-over';
  g.drawImage(canvas, 0, 0);
  return shape;
}

export function spinFrames(kind: ThrowKind) {
  return (spinCache[kind] ??= (() => {
    const surface = voxelSurface(MODELS[kind]);
    return Array.from({ length: SPIN_FRAMES }, (_, i) =>
      renderSpin(surface, (i / SPIN_FRAMES) * Math.PI * 2),
    );
  })());
}

// неподвижная картинка предмета
export function paintItem(canvas: HTMLCanvasElement, kind: ThrowKind) {
  canvas.width = canvas.height = SPRITE_SIZE;
  canvas.getContext('2d')!.drawImage(spinFrames(kind)[1], 0, 0);
}

// turn: сколько оборотов сделал предмет
export function drawSpin(c: Brush, kind: ThrowKind, x: number, y: number, size: number, turn: number) {
  const frame = ((Math.floor(turn * SPIN_FRAMES) % SPIN_FRAMES) + SPIN_FRAMES) % SPIN_FRAMES;
  c.imageSmoothingEnabled = false;
  c.drawImage(spinFrames(kind)[frame], Math.round(x - size / 2), Math.round(y - size / 2), size, size);
}
