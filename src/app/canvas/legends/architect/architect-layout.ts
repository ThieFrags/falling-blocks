/** Архитектор: где на холсте поле и сам босс, цвета приёмов */
import type { Point } from '../../../../domain/types';
import { ARCHITECT } from '../../../../domain/config/modes/legend-architect';
import type { WorkKind } from '../../../../domain/mechanics/legends/architect/architect-works';

export const CELL = 30;
export const VIEW = { width: 660, height: 640 };
export const FIELD = {
  x: 36, // слева остаётся место для блоков, которые секция вынесет за край
  y: 20,
  width: ARCHITECT.field.width * CELL,
  height: ARCHITECT.field.height * CELL,
};

// спрайт: левый верхний угол на холсте и во сколько раз увеличен
export const SPRITE = { x: 270, y: 1, scale: 3 };
export const toSprite = ([x, y]: Point): Point => [
  (x - SPRITE.x) / SPRITE.scale,
  (y - SPRITE.y) / SPRITE.scale,
];

// линия под рядом row на холсте
export const lineY = (row: number) => FIELD.y + (row + 1) * CELL;

export const WORK_COLORS: Record<WorkKind, string> = {
  scaffold: '#dff0ff',
  bridge: '#ffd23f',
  demolish: '#ff6b4a',
  shift: '#ff7ad9',
};
export const WORK_NAMES: Record<WorkKind, string> = {
  scaffold: 'Леса',
  bridge: 'Мост',
  demolish: 'Снос',
  shift: 'Сдвиг',
};
