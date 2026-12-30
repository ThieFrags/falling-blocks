/** мелкий холст и хранение спрайтов: пиксели остаются ровными, а рисуется каждый один раз */
import { type PixelPainter, pixelPainter } from '../../sprites/pixels';

export interface PixelLayer {
  canvas: HTMLCanvasElement;
  c: CanvasRenderingContext2D;
  clear: () => void;
}

export function createPixelLayer(width: number, height: number): PixelLayer {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  return { canvas, c, clear: () => c.clearRect(0, 0, width, height) };
}

export function pixelSprite(width: number, height: number, paint: (p: PixelPainter) => void) {
  const { canvas, c } = createPixelLayer(width, height),
    p = pixelPainter(width, height);
  paint(p);
  p.paint(c);
  return canvas;
}

export interface SpriteStore {
  get: (key: string, make: () => HTMLCanvasElement) => HTMLCanvasElement;
}

// Картинки по ключу; давно не нужные уходят
export function createSpriteStore(limit: number): SpriteStore {
  const sprites = new Map<string, HTMLCanvasElement>();
  return {
    get(key, make) {
      const known = sprites.get(key);
      if (known) {
        sprites.delete(key);
        sprites.set(key, known);
        return known;
      }
      const sprite = make();
      sprites.set(key, sprite);
      if (sprites.size > limit) sprites.delete(sprites.keys().next().value!);
      return sprite;
    },
  };
}

// Разрезать картинку: pieceOf говорит, какому куску принадлежит точка, −1 никакому
export function cutSprite(
  sprite: HTMLCanvasElement,
  count: number,
  pieceOf: (x: number, y: number) => number,
) {
  const { width, height } = sprite;
  const pieces = Array.from({ length: count }, () => createPixelLayer(width, height)),
    sums = pieces.map(() => ({ x: 0, y: 0, count: 0 }));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = pieceOf(x, y);
      if (i < 0) continue;
      pieces[i].c.drawImage(sprite, x, y, 1, 1, x, y, 1, 1);
      sums[i].x += x + 0.5;
      sums[i].y += y + 0.5;
      sums[i].count++;
    }
  // середина куска: вокруг неё его вращать
  return pieces.map(({ canvas }, i) => ({
    canvas,
    x: sums[i].x / (sums[i].count || 1),
    y: sums[i].y / (sums[i].count || 1),
  }));
}
export type SpritePiece = ReturnType<typeof cutSprite>[number];
