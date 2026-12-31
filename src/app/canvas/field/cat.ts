/** кот */
import { cat } from '../../../domain/state/state';
import { catY } from '../../../domain/mechanics/field/cat';
import { el } from '../../common/dom';
import { CELL } from './canvas';
import { pixelPainter } from '../sprites/pixels';
import type { Brush } from '../pixi/brush';

// Кот 18 на 14 пикселей: идёт, сидит или ест.
export let catCanvas: HTMLCanvasElement | null = null;

export function drawCat(c: Brush) {
  catCanvas ??= el('canvas');
  const W = 20,
    H = 15,
    p = pixelPainter(W, H),
    t = performance.now(),
    fur = '#f0953a',
    dark = '#b9621c',
    step = Math.floor(t / 140) % 2;
  if (cat.mood === 'walk') {
    p.oval(8, 9, 6, 3, fur);
    for (const x of [4, 7, 10, 12]) p.rect(x, 11, x, 13 - ((x + step) % 2), fur);
    p.line(2, 8, 1, 3 + step, dark);
    for (const x of [5, 8, 11]) p.rect(x, 6, x, 8, dark);
  } else {
    p.oval(9, 10, 5, 4, fur);
    p.rect(5, 13, 13, 13, fur);
    p.line(4, 12, 1, 9 + (Math.floor(t / 500) % 2), dark);
    for (const y of [8, 10]) p.rect(5, y, 7, y, dark);
  }
  // голова с ушами
  const hy = cat.mood === 'eat' ? 7 + step : 5;
  p.oval(14, hy + 1, 3.6, 3, fur);
  p.poly(
    [
      [11, hy - 1],
      [11, hy - 4],
      [13, hy - 2],
    ],
    fur,
  );
  p.poly(
    [
      [17, hy - 1],
      [17, hy - 4],
      [15, hy - 2],
    ],
    fur,
  );
  p.dot(13, hy + 1, '#1b1b22');
  p.dot(16, hy + 1, '#1b1b22');
  p.dot(15, hy + 2, '#ff8fb8');
  if (cat.mood === 'eat') {
    p.rect(15, hy + 4, 18, hy + 5, '#8fd6ea');
    p.dot(19, hy + 4, '#8fd6ea');
  }
  if (cat.mood === 'sit' && t % 2600 < 200) p.rect(13, hy + 1, 16, hy + 1, dark);
  catCanvas.width = W;
  catCanvas.height = H;
  p.paint(catCanvas.getContext('2d')!);
  const w = CELL * 1.75,
    h = (w * H) / W,
    x = (cat.x + 0.5) * CELL,
    y = (catY() + 1) * CELL;
  c.save();
  c.imageSmoothingEnabled = false;
  c.translate(x, y - h);
  if (cat.dir < 0) c.scale(-1, 1);
  c.drawImage(catCanvas, -w / 2, 0, w, h);
  c.restore();
}
