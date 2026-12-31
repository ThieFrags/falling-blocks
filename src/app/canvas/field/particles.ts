/** огонь и искры внутри поля: рисование */
import { el } from '../../common/dom';
import { fx } from './fx';
import type { Brush } from '../pixi/brush';

// Пятно каждого цвета рисуем один раз: за четыре ряда искр больше тысячи, и свой градиент каждой тормозит кадр.
const SPOT_SIZE = 64;
const spots = new Map<string, HTMLCanvasElement>();
export function spotSprite(color: string) {
  const ready = spots.get(color);
  if (ready) return ready;
  const sprite = Object.assign(el('canvas'), { width: SPOT_SIZE, height: SPOT_SIZE });
  const c = sprite.getContext('2d')!,
    half = SPOT_SIZE / 2,
    g = c.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, `rgb(${color})`);
  g.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = g;
  c.fillRect(0, 0, SPOT_SIZE, SPOT_SIZE);
  spots.set(color, sprite);
  return sprite;
}

export function drawParticles(ctx: Brush) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of fx.particles) {
    const k = p.life / p.max;
    const r = p.flash ? (20 + (1 - k) * 130) * (p.size || 1) : p.r * (0.4 + k * 0.6);
    const col = p.col
      ? p.col
      : p.flash
        ? '255,190,80'
        : k > 0.65
          ? '255,230,120'
          : k > 0.35
            ? '255,130,30'
            : '210,40,20';
    ctx.globalAlpha = k;
    ctx.drawImage(spotSprite(col), p.px - r, p.py - r, r * 2, r * 2);
  }
  ctx.restore();
}
