/** частицы вокруг точки: кольцо, пыль на орбите, спираль внутрь */
import { random } from '../../../common/dom';

interface Mote {
  angle: number;
  far: number; // 0 у внутреннего края, 1 у внешнего
  speed: number;
  size: number;
  color: string;
}
export interface Swirl {
  motes: Mote[];
  inner: number;
  outer: number;
}

export const createSwirl = (
  count: number,
  {
    inner,
    outer,
    size,
    colors,
  }: { inner: number; outer: number; size: [min: number, max: number]; colors: string[] },
): Swirl => ({
  inner,
  outer,
  motes: Array.from({ length: count }, (_, i) => ({
    angle: ((i + random(0, 0.8)) / count) * Math.PI * 2,
    far: random(0, 1),
    speed: random(0.75, 1.25),
    size: Math.round(random(size[0], size[1])),
    color: colors[i % colors.length],
  })),
});

// angle и fall копит сцена: поэтому кольцо тормозит и разворачивается без скачка.
// fall: сколько раз частица прошла путь снаружи внутрь
export function drawSwirl(
  c: CanvasRenderingContext2D,
  { motes, inner, outer }: Swirl,
  {
    x,
    y,
    angle,
    fall = 0,
    flat = 1,
    tilt = 0,
    alpha = 1,
    grid = 1,
    tail = 0,
    together = false,
  }: SwirlOptions,
) {
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  c.save();
  for (const mote of motes) {
    // together: все на одном расстоянии сдвигаются к центру вместе, а не по кругу
    const far = together ? mote.far * (1 - fall) : (((mote.far - fall * mote.speed) % 1) + 1) % 1,
      r = together ? (inner + (outer - inner) * mote.far) * (1 - fall) : inner + (outer - inner) * far,
      turned = mote.angle + angle * (together ? 1 : mote.speed) + (tail ? (1 - far) ** 2 * 2.2 : 0),
      fade = together ? 1 : Math.min(1, far * 5, (1 - far) * 3);
    c.fillStyle = mote.color;
    for (let i = 0; i <= tail; i++) {
      const back = r + i * mote.size * 1.4,
        a = turned - i * 0.02,
        px = Math.cos(a) * back,
        py = Math.sin(a) * back * flat;
      c.globalAlpha = (alpha * fade) / (1 + i);
      c.fillRect(
        Math.round((x + px * cos - py * sin) / grid) * grid,
        Math.round((y + px * sin + py * cos) / grid) * grid,
        mote.size,
        mote.size,
      );
    }
  }
  c.restore();
}
interface SwirlOptions {
  x: number;
  y: number;
  angle: number;
  fall?: number;
  flat?: number; // сплющить в эллипс
  tilt?: number;
  alpha?: number;
  grid?: number; // сторона пикселя, к которой прилипают частицы
  tail?: number; // сколько следов тянется за каждой
  together?: boolean;
}
