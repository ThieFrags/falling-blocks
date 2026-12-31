/** рисование по пикселям */
import type { Brush } from '../pixi/brush';
import { markRepainted } from '../pixi/repaint';

// Рисование по пикселям без сглаживания: спрайты боссов и предметов.
export function pixelPainter(w: number, h: number) {
  const px = Array<string | null>(w * h).fill(null);
  const dot = (x: number, y: number, color: string) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && x < w && y >= 0 && y < h) px[y * w + x] = color;
  };
  const rect = (x0: number, y0: number, x1: number, y1: number, color: string) => {
    for (let y = Math.round(y0); y <= Math.round(y1); y++)
      for (let x = Math.round(x0); x <= Math.round(x1); x++) dot(x, y, color);
  };
  const oval = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry + 1; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx + 1; x++)
        if (((x - cx) / (rx + 0.35)) ** 2 + ((y - cy) / (ry + 0.35)) ** 2 <= 1) dot(x, y, color);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, color: string) => {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1;
    for (let i = 0; i <= n; i++) dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, color);
  };
  const poly = (points: number[][], color: string) => {
    const ys = points.map(p => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const cuts: number[] = [];
      points.forEach(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length];
        if (y0 <= y !== y1 <= y) cuts.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) rect(cuts[i], y, cuts[i + 1], y, color);
    }
    points.forEach((p, i) => {
      const next = points[(i + 1) % points.length];
      line(p[0], p[1], next[0], next[1], color);
    });
  };
  // дуга толщиной size; углы в градусах по часовой от направления вправо
  const arc = (cx: number, cy: number, r: number, from: number, to: number, size: number, color: string) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy),
          a = ((Math.atan2(y - cy, x - cx) * 180) / Math.PI + 360) % 360;
        if (d <= r && d > r - size && a >= from && a <= to) dot(x, y, color);
      }
  };
  const ball = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
    shade: string,
    light: string,
  ) => {
    oval(x, y, rx, ry, shade);
    oval(x, y - 1, rx, ry - 1, color);
    oval(x - rx * 0.35, y - ry * 0.45, rx * 0.4, ry * 0.3, light);
  };
  // тёмный контур вокруг силуэта и перенос на холст
  const paint = (c: Brush, dx = 0, dy = 0) => {
    const solid = (x: number, y: number) => x >= 0 && x < w && y >= 0 && y < h && px[y * w + x];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const color =
          px[y * w + x] ||
          ((solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1)) && '#120c16');
        if (!color) continue;
        c.fillStyle = color;
        c.fillRect(dx + x, dy + y, 1, 1);
      }
    if ('canvas' in c) markRepainted(c.canvas as HTMLCanvasElement); // спрайт мог рисоваться не первый раз
  };
  return { dot, rect, oval, line, poly, arc, ball, paint };
}

export type PixelPainter = ReturnType<typeof pixelPainter>;
