/** пятно света: градиент рисуется один раз на цвет, дальше только растягивается */
import type { Brush } from '../../pixi/brush';
const SIZE = 64;
const spots = new Map<string, HTMLCanvasElement>();

function spotOf(color: string) {
  let spot = spots.get(color);
  if (spot) return spot;
  spot = document.createElement('canvas');
  spot.width = spot.height = SIZE;
  const c = spot.getContext('2d')!,
    half = SIZE / 2,
    light = c.createRadialGradient(half, half, 0, half, half, half);
  light.addColorStop(0, color);
  light.addColorStop(0.45, color + '66');
  light.addColorStop(1, color + '00');
  c.fillStyle = light;
  c.fillRect(0, 0, SIZE, SIZE);
  spots.set(color, spot);
  return spot;
}

// color в виде #rrggbb
export function drawGlow(c: Brush, x: number, y: number, radius: number, color: string, alpha: number) {
  if (alpha <= 0 || radius <= 0) return;
  c.save();
  c.globalAlpha *= Math.min(1, alpha);
  c.imageSmoothingEnabled = true;
  c.drawImage(spotOf(color), x - radius, y - radius, radius * 2, radius * 2);
  c.restore();
}
