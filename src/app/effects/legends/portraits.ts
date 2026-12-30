/** маленькие картинки для заставок и карточек: портреты боссов и фигуры из блоков */
import type { LegendKey } from '../../../domain/types';
import { COLORS, SHAPES } from '../../../domain/config/shared/piece-shapes';
import { createBattle, matrixCells } from '../../../domain/arena/legend';
import { LEGENDS } from '../../../domain/mechanics/legends/legend-list';
import { drawBlock } from '../../canvas/field/block';
import { LEGEND_VIEWS } from '../../canvas/legends/legend-views';
import { tickMotions } from '../../canvas/legends/motion';
import { el } from '../../common/dom';

type Crop = [x: number, y: number, width: number, height: number];

// где на облике лицо
const FACES: Record<LegendKey, Crop[]> = {
  magnitude: [
    [172, 0, 184, 66],
    [172, 632, 184, 68],
  ],
  twins: [
    [130, 0, 202, 89],
    [130, 619, 202, 89],
  ],
  eater: [[172, 532, 98, 98]],
  keeper: [[372, 66, 240, 178]],
  architect: [[348, 122, 200, 164]],
  singularity: [[230, 230, 220, 220]],
};
const portraits = new Map<LegendKey, HTMLCanvasElement>();

const SETTLE_FRAMES = 60,
  FRAME_MS = 16;

// лица одного босса друг под другом; рисуем один раз
export function portraitOf(key: LegendKey) {
  const ready = portraits.get(key);
  if (ready) return ready;
  const { size, createScene } = LEGEND_VIEWS[key],
    whole = el('canvas'),
    faces = FACES[key],
    portrait = el('canvas');
  Object.assign(whole, size);
  const battle = createBattle(LEGENDS[key]),
    scenery = createScene();
  // в первый миг многие моргают
  for (let i = 0; i < SETTLE_FRAMES; i++) {
    tickMotions(scenery.motions, FRAME_MS);
    scenery.tick?.(battle, FRAME_MS);
  }
  scenery.draw(whole.getContext('2d')!, battle);
  portrait.width = Math.max(...faces.map(([, , width]) => width));
  portrait.height = faces.reduce((sum, [, , , height]) => sum + height, 0);
  const c = portrait.getContext('2d')!;
  let top = 0;
  for (const [x, y, width, height] of faces) {
    c.drawImage(whole, x, y, width, height, 0, top, width, height);
    top += height;
  }
  portraits.set(key, portrait);
  return portrait;
}

const CELL = 26;
let pieces: HTMLCanvasElement[] | null = null;

// все семь фигур отдельными картинками
export const pieceSprites = () =>
  (pieces ??= SHAPES.map((shape, i) => {
    const sprite = el('canvas');
    Object.assign(sprite, { width: shape[0].length * CELL, height: shape.length * CELL });
    const c = sprite.getContext('2d')!;
    for (const [x, y] of matrixCells(shape)) drawBlock(c, x, y, COLORS[i], CELL);
    return sprite;
  }));
