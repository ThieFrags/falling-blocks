/** трещины: растут ломаными от точки, светятся изнутри */
import { seededRandom } from '../../../../domain/common/random';
import type { Point } from '../../../../domain/types';
import type { PixelPainter } from '../../sprites/pixels';

export interface Crack {
  points: Point[];
  start: number; // с какой доли роста начинается: ветки позже ствола
}

export function createCracks(
  seed: number,
  { from, count, length, branch = 0.35 }: { from: Point; count: number; length: number; branch?: number },
): Crack[] {
  const next = seededRandom(seed),
    cracks: Crack[] = [];
  const grow = ([x, y]: Point, angle: number, left: number, start: number) => {
    const points: Point[] = [[x, y]];
    while (left > 0) {
      const step = 3 + next() * 5,
        turned = angle + (next() - 0.5) * 1.5;
      x += Math.cos(turned) * step;
      y += Math.sin(turned) * step;
      left -= step;
      points.push([x, y]);
      if (left > length * 0.2 && next() < branch)
        grow(
          [x, y],
          angle + (next() < 0.5 ? -1 : 1) * (0.7 + next() * 0.6),
          left * 0.6,
          start + (1 - left / length) * 0.6,
        );
    }
    cracks.push({ points, start });
  };
  for (let i = 0; i < count; i++) grow(from, ((i + next() * 0.6) / count) * Math.PI * 2, length, 0);
  return cracks;
}

// grown от 0 до 1; hot светится посередине, glow по краям; inside отсекает лишнее за силуэтом
export function paintCracks(
  p: PixelPainter,
  cracks: Crack[],
  grown: number,
  { glow, hot }: { glow: string; hot: string },
) {
  const draw = (color: string, dy: number, until: number) => {
    for (const { points, start } of cracks) {
      const share = Math.max(0, until - start) / (1 - start || 1),
        end = Math.min(points.length - 1, share * (points.length - 1));
      for (let i = 0; i < end; i++) {
        const [x0, y0] = points[i],
          [x1, y1] = points[i + 1],
          k = Math.min(1, end - i);
        p.line(x0, y0 + dy, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + dy, color);
      }
    }
  };
  draw(glow, 1, grown);
  draw(glow, 0, grown);
  draw(hot, 0, grown * 0.7);
}
