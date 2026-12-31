/** заготовки для слоя света: рисуются один раз на обычном холсте */
import { el } from '../../common/dom';
import type { Brush } from '../../canvas/pixi/brush';

type Paint = (c: Brush, w: number, h: number) => void;

function paint(w: number, h: number, draw: Paint) {
  const canvas = el('canvas');
  Object.assign(canvas, { width: w, height: h });
  draw(canvas.getContext('2d')!, w, h);
  return canvas;
}

function fillRadial(c: Brush, size: number, stops: [at: number, color: string][]) {
  const half = size / 2,
    g = c.createRadialGradient(half, half, 0, half, half, half);
  for (const [at, color] of stops) g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
}

// мягкое пятно света, белое: цвет даёт tint
export const paintHalo = () =>
  paint(128, 128, (c, size) =>
    fillRadial(c, size, [
      [0, '#fff'],
      [0.25, '#ffffff80'],
      [0.6, '#ffffff1c'],
      [1, '#fff0'],
    ]),
  );

// фронт волны: яркая кромка, внутри гаснущий след
export const paintWave = () =>
  paint(256, 256, (c, size) =>
    fillRadial(c, size, [
      [0.45, '#fff0'],
      [0.8, '#ffffff2a'],
      [0.93, '#ffffffd0'],
      [0.96, '#fff'],
      [1, '#fff0'],
    ]),
  );

// края слоя: ими стираем свет, чтобы он гас плавно, а не обрывался по линии
export const paintEdges = (w: number, h: number, margin: number) =>
  paint(w, h, c => {
    for (const [x0, y0, x1, y1] of [
      [0, 0, margin, 0],
      [w, 0, w - margin, 0],
      [0, 0, 0, margin],
      [0, h, 0, h - margin],
    ]) {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, '#fff');
      g.addColorStop(1, '#fff0');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
  });

// три точки высотой: две светлые, одна тёмная; по ширине полоски люминофора
export const paintScanlines = () =>
  paint(3, 3, c => {
    ['#ff203a12', '#20ff6012', '#3060ff12'].forEach((color, x) => {
      c.fillStyle = color;
      c.fillRect(x, 0, 1, 3);
    });
    c.fillStyle = '#0000004d';
    c.fillRect(0, 2, 3, 1);
  });

// выпуклое стекло: тёмные края и углы, слабый блик сверху
export const paintGlass = () =>
  paint(300, 600, (c, w, h) => {
    c.save();
    c.scale(w, h);
    const edge = c.createRadialGradient(0.5, 0.5, 0.42, 0.5, 0.5, 0.74);
    edge.addColorStop(0, '#0000');
    edge.addColorStop(1, '#000000a0');
    c.fillStyle = edge;
    c.fillRect(0, 0, 1, 1);
    c.restore();
    const shine = c.createLinearGradient(0, 0, w * 0.55, h * 0.3);
    shine.addColorStop(0, '#ffffff1a');
    shine.addColorStop(1, '#fff0');
    c.fillStyle = shine;
    c.fillRect(0, 0, w, h);
  });

// светлая полоса, которая медленно едет вниз
export const paintBand = () =>
  paint(4, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff0');
    g.addColorStop(0.8, '#ffffff0d');
    g.addColorStop(1, '#fff0');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
