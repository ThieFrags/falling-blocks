/** пиксельный глаз: веки, радужка, зрачок; годится любому боссу */
import type { Point } from '../../../../domain/types';
import type { PixelPainter } from '../../sprites/pixels';

export interface EyeColors {
  white: string; // белок
  iris: string;
  glow: string; // радужка у самого зрачка
  fleck: string; // лучики на радужке
  ring: string; // край радужки
  spark: string; // блик
  pupil: string;
  lid: string; // линия век
}
export interface EyeLook {
  x: number;
  y: number;
  width: number;
  height: number; // при полностью открытом
  open: number; // 0 закрыт, 1 открыт, больше 1 распахнут
  gaze: Point; // куда смотрит, каждая ось от −1 до 1
  iris: number; // радиус радужки
  pupil: Point; // полуширина и полувысота зрачка
  tilt?: number; // поворот зрачка в радианах
}

const FLECKS = 11;

export function paintEye(p: PixelPainter, look: EyeLook, colors: EyeColors) {
  const { x, y, width, height, open, gaze, iris, pupil, tilt = 0 } = look,
    a = width / 2,
    b = (height / 2) * open;
  if (b < 0.8) {
    // закрыт: дуга вниз
    for (let i = -a; i <= a; i++) p.dot(x + i, y + Math.round((1 - (i / a) ** 2) * 1.6), colors.lid);
    return;
  }
  const reachX = Math.max(0, a - iris * 1.15),
    reachY = Math.max(0, b - iris * 0.75),
    [ix, iy] = [x + gaze[0] * reachX, y + gaze[1] * reachY],
    [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const edge = (dx: number) => b * Math.sqrt(Math.max(0, 1 - (dx / (a + 0.5)) ** 2)) ** 1.15;
  for (let dy = -Math.ceil(b) - 1; dy <= b + 1; dy++)
    for (let dx = -Math.ceil(a); dx <= a; dx++) {
      const limit = edge(dx);
      if (Math.abs(dy) > limit) {
        if (Math.abs(dy) <= limit + 1.2) p.dot(x + dx, y + dy, colors.lid);
        continue;
      }
      const [fromX, fromY] = [x + dx - ix, y + dy - iy],
        far = Math.hypot(fromX, fromY),
        [px, py] = [fromX * cos + fromY * sin, -fromX * sin + fromY * cos];
      let color = colors.white;
      if (far <= iris) {
        const isFleck = Math.sin(Math.atan2(fromY, fromX) * FLECKS + far * 0.3) > 0.45;
        color =
          far > iris - 1.4
            ? colors.ring
            : far <= iris * 0.6
              ? colors.glow
              : isFleck
                ? colors.fleck
                : colors.iris;
      }
      if ((px / (pupil[0] + 0.3)) ** 2 + (py / (pupil[1] + 0.3)) ** 2 <= 1) color = colors.pupil;
      p.dot(x + dx, y + dy, color);
    }
  if (b > 3) {
    p.dot(ix - iris * 0.45, iy - iris * 0.45, colors.spark);
    p.dot(ix - iris * 0.45 + 1, iy - iris * 0.45, colors.spark);
  }
}
