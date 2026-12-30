/** Близнецы: что где стоит на холсте */
import { TWINS } from '../../../../domain/config/modes/legend-twins';
import type { Side } from '../../../../domain/arena/mechanics/split-field';
import { EYE_CENTER, EYE_GRID, EYE_PIXEL } from './twins-eye';

export const CELL = 24;
export const SIZE = { width: 460, height: 708 };
export const WELL = {
  x: 110,
  y: 90,
  width: TWINS.field.width * CELL,
  height: TWINS.field.height * CELL,
};
export const MIDDLE = WELL.y + WELL.height / 2; // линия между половинами
export const inward = (side: Side) => (side === 'up' ? 1 : -1); // от глаза в глубину поля

// угол, от которого рисуется глаз, и его середина
export const eyeCorner = (side: Side): [number, number] => [
  (SIZE.width - EYE_GRID.width * EYE_PIXEL) / 2,
  side === 'up' ? 0 : SIZE.height - EYE_GRID.height * EYE_PIXEL,
];
export const eyePoint = (side: Side): [number, number] => [
  SIZE.width / 2,
  side === 'up' ? EYE_CENTER.y * EYE_PIXEL : SIZE.height - EYE_CENTER.y * EYE_PIXEL,
];
// край поля у глаза
export const edgeOf = (side: Side) => (side === 'up' ? WELL.y : WELL.y + WELL.height);
