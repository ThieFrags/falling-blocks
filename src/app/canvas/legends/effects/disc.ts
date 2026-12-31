/** светящийся диск вокруг тяжёлого тела: дальняя половина за ним, ближняя перед ним */
import { seededRandom } from '../../../../domain/common/random';
import type { Brush } from '../../pixi/brush';

const SIZE = 128; // текстура рисуется один раз
const SEED = 7;

// colors от внутреннего края к внешнему; inner: где диск начинается, доля радиуса
export function createDisc({ colors, inner = 0.42 }: { colors: string[]; inner?: number }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d')!,
    next = seededRandom(SEED),
    middle = SIZE / 2;
  for (let r = inner * middle; r < middle; r += 1) {
    const far = (r - inner * middle) / (middle * (1 - inner)),
      color = colors[Math.min(colors.length - 1, Math.floor(far * colors.length))];
    // у каждого кольца свои дуги: при вращении видно, как материя течёт
    let angle = next() * Math.PI * 2;
    const end = angle + Math.PI * 2;
    while (angle < end) {
      const long = 0.3 + next() * 1.4;
      c.globalAlpha = (1 - far * 0.8) * (next() < 0.3 ? 0.15 : 0.55 + next() * 0.45);
      c.strokeStyle = color;
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(middle, middle, r, angle, Math.min(end, angle + long));
      c.stroke();
      angle += long;
    }
  }
  return canvas;
}

export function drawDisc(
  c: Brush,
  disc: HTMLCanvasElement,
  { x, y, radius, flat, tilt, spin, part, alpha = 1 }: DiscOptions,
) {
  if (alpha <= 0 || radius < 1) return;
  c.save();
  c.globalAlpha *= alpha;
  c.translate(x, y);
  c.rotate(tilt);
  if (part !== 'all') {
    c.beginPath();
    c.rect(-radius, part === 'back' ? -radius : 0, radius * 2, radius);
    c.clip();
  }
  c.scale(1, flat);
  c.rotate(spin);
  c.drawImage(disc, -radius, -radius, radius * 2, radius * 2);
  c.restore();
}
interface DiscOptions {
  x: number;
  y: number;
  radius: number;
  flat: number;
  tilt: number;
  spin: number;
  part: 'back' | 'front' | 'all';
  alpha?: number;
}
