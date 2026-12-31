/** сгоревшая вещь: иконка сереет и осыпается пикселями */
import type { IconKey } from '../../../domain/types';
import { random } from '../../common/dom';
import { icon } from './icons';
import type { Brush } from '../pixi/brush';

interface Crumb {
  x: number;
  y: number;
  color: number[];
  delay: number;
  drift: number;
}
export const CRUMBLE_MS = 1300;
const ASH = [87, 82, 92],
  SCALE = 2, // точек холста на пиксель иконки
  CRUMBLE_HEIGHT = 1.75, // холст выше иконки: снизу место, куда сыпаться. То же в .upg-crumbs
  FALL_PIXELS = 11, // насколько ниже своего места уйдёт пиксель
  ROW_DELAY_MS = 55, // нижние ряды осыпаются первыми
  JITTER_MS = 140,
  DRIFT_PIXELS = 2.5,
  FALL_MS = 650;

export function crumbsOf(name: IconKey, color?: string): { size: number; crumbs: Crumb[] } {
  const source = icon(name, color),
    size = source.width,
    { data } = source.getContext('2d')!.getImageData(0, 0, size, size);
  const crumbs: Crumb[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = data.slice((y * size + x) * 4);
      if (!a) continue;
      crumbs.push({
        x,
        y,
        color: [r, g, b],
        delay: ((size - 1 - y) / size) * 8 * ROW_DELAY_MS + random(0, JITTER_MS),
        drift: random(-DRIFT_PIXELS, DRIFT_PIXELS),
      });
    }
  return { size, crumbs };
}

// размер холста под осыпающуюся вещь
export const crumbsCanvas = ({ size }: { size: number }) => ({
  width: size * SCALE,
  height: size * SCALE * CRUMBLE_HEIGHT,
});

// ms: сколько прошло с конца вращения
export function drawCrumbs(c: Brush, { size, crumbs }: ReturnType<typeof crumbsOf>, ms: number) {
  const unit = size / 8; // иконки бывают 8×8 и 16×16
  for (const { x, y, color, delay, drift } of crumbs) {
    const t = Math.min(1, Math.max(0, (ms - delay) / FALL_MS));
    if (t === 1) continue;
    c.globalAlpha = 1 - t * t;
    const gray = Math.min(1, t * 1.6);
    c.fillStyle = `rgb(${color.map((v, i) => Math.round(v + (ASH[i] - v) * gray)).join()})`;
    c.fillRect((x + drift * unit * t) * SCALE, (y + FALL_PIXELS * unit * t * t) * SCALE, SCALE, SCALE);
  }
}
