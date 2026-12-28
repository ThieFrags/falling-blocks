/** огонь и искры внутри поля: рисование */
import { fx } from '../core/state';

export function drawParticles(ctx: CanvasRenderingContext2D) {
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
    const g = ctx.createRadialGradient(p.px, p.py, 0, p.px, p.py, r);
    g.addColorStop(0, 'rgba(' + col + ',' + k + ')');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.px, p.py, r, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}
