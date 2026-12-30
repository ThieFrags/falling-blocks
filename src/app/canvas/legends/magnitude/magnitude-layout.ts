/** Магнитуда: где на холсте поле, подкова и лица */
import type { Point } from '../../../../domain/types';
import { MAGNITUDE } from '../../../../domain/config/modes/legend-magnitude';

export const CELL = 28;
export const PIXEL = 2; // логических точек в пикселе рисунка
const { width, height } = MAGNITUDE.field;

export const FIELD = { x: 124, y: 70, width: width * CELL, height: height * CELL };
export const SIZE = { width: 480, height: FIELD.height + FIELD.y * 2 };

// Подкова обнимает поле слева. Ось: верхнее плечо, дуга, спинка, дуга, нижнее плечо. Числа в пикселях рисунка
const AXIS = { armEnd: 132, bend: 66, radius: 44, top: 17, bottom: SIZE.height / PIXEL - 18 };
export const BACK_X = AXIS.bend - AXIS.radius;
const ARM = AXIS.armEnd - AXIS.bend,
  ARC = (Math.PI / 2) * AXIS.radius,
  BACK = AXIS.bottom - AXIS.top - AXIS.radius * 2;
export const AXIS_LENGTH = ARM * 2 + ARC * 2 + BACK;

export interface OnAxis {
  far: number; // от оси наружу; внутрь отрицательное
  along: number; // путь от верхнего полюса
  normal: Point; // куда смотрит наружная сторона
}

// ближайшее место оси к пикселю
export function projectToAxis(x: number, y: number): OnAxis {
  const isUpper = y < (AXIS.top + AXIS.bottom) / 2,
    centerY = isUpper ? AXIS.top + AXIS.radius : AXIS.bottom - AXIS.radius,
    outward = isUpper ? -1 : 1;
  const mirrored = (along: number) => (isUpper ? along : AXIS_LENGTH - along);
  if (x >= AXIS.bend)
    return {
      far: (y - (isUpper ? AXIS.top : AXIS.bottom)) * outward,
      along: mirrored(AXIS.armEnd - x),
      normal: [0, outward],
    };
  if ((y - centerY) * outward < 0)
    return { far: BACK_X - x, along: ARM + ARC + (y - AXIS.top - AXIS.radius), normal: [-1, 0] };
  const dx = x - AXIS.bend,
    dy = y - centerY,
    r = Math.hypot(dx, dy) || 1;
  return {
    far: r - AXIS.radius,
    along: mirrored(ARM + Math.atan2(-dx, dy * outward) * AXIS.radius),
    normal: [dx / r, dy / r],
  };
}

// точка оси по пути от верхнего полюса, в точках холста
export function pointOnAxis(along: number): Point {
  const isUpper = along < AXIS_LENGTH / 2,
    way = isUpper ? along : AXIS_LENGTH - along,
    outward = isUpper ? -1 : 1,
    edge = isUpper ? AXIS.top : AXIS.bottom,
    centerY = edge - outward * AXIS.radius;
  let [x, y] = [AXIS.armEnd - way, edge];
  if (way > ARM + ARC) [x, y] = [BACK_X, centerY - outward * (way - ARM - ARC)];
  else if (way > ARM) {
    const angle = (way - ARM) / AXIS.radius;
    [x, y] = [AXIS.bend - Math.sin(angle) * AXIS.radius, centerY + outward * Math.cos(angle) * AXIS.radius];
  }
  return [x * PIXEL, y * PIXEL];
}

export type Pole = 'top' | 'bottom';
export const POLES: Pole[] = ['top', 'bottom'];
// середина лица
export const headCenter = (pole: Pole): Point => [
  FIELD.x + FIELD.width / 2,
  pole === 'top' ? 34 : SIZE.height - 34,
];
export const DIAL: Point = [BACK_X * PIXEL, SIZE.height / 2];
