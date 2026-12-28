/** лазеры за серию ×5 */
import type { Show } from '../types';
import { audio } from '../core/state';
import { blast } from '../audio/effects';
import { hiss, tone } from '../audio/synth';
import { boardRect } from '../render/canvas';
import { random, reducedMotion } from '../render/dom';
import { drawExplosions, drawTitle, shakeScreen, showExplosion, startShow } from './shows';

// серия ×5: лазеры с краёв экрана проходят по блокам, потом общий залп
export function laserShow(burnRow: () => void) {
  startShow('laser', 2800, 1700, e => {
    const r = boardRect(),
      floor = r.bottom - r.height / 40;
    for (let i = 0; i < 7; i++) showExplosion(e, r.left + (r.width * (i + 0.5)) / 7, floor, 2);
    for (let i = 0; i < 8; i++)
      showExplosion(
        e,
        random(innerWidth * 0.08, innerWidth * 0.92),
        random(innerHeight * 0.15, innerHeight * 0.85),
        random(1.2, 2.2),
      );
    showExplosion(e, r.left + r.width / 2, floor, 4.5);
    shakeScreen(700, 15);
    blast(4);
    if (audio.ctx) tone(audio.ctx.currentTime, 70, 'sine', 1.4, 1.3, 20, audio.sfxBus);
    burnRow();
  });
  shakeScreen(1700, 2.5);
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  tone(t, 90, 'sawtooth', 0.35, 0.5, 900, audio.sfxBus); // зарядка
  for (let i = 0; i < 9; i++) {
    tone(t + 0.3 + i * 0.15, 1500 - i * 60, 'sawtooth', 0.22, 0.16, 220, audio.sfxBus);
    hiss(t + 0.3 + i * 0.15, 3000, 0.25, 0.1, audio.sfxBus);
  }
}

export function drawLaser(c: CanvasRenderingContext2D, e: Show, W: number, H: number, dt: number) {
  const r = boardRect(),
    t = e.t,
    floor = r.bottom - r.height / 40;
  c.fillStyle = `rgba(0,0,0,${0.22 * Math.min(1, t / 300) * Math.min(1, (e.dur - t) / 500)})`;
  c.fillRect(0, 0, W, H);
  const guns = [
    [0, 0.12],
    [0, 0.5],
    [0, 0.88],
    [1, 0.2],
    [1, 0.6],
    [1, 0.95],
  ];
  c.globalCompositeOperation = 'lighter';
  if (t < 1800) {
    const charge = Math.min(1, t / 350),
      sweep = Math.min(1, Math.max(0, (t - 300) / 1400));
    guns.forEach(([side, at], i) => {
      const gx = side * W,
        gy = H * at,
        hue = i % 2 ? 190 : 345;
      const glow = c.createRadialGradient(gx, gy, 0, gx, gy, 20 + 70 * charge);
      glow.addColorStop(0, '#fff');
      glow.addColorStop(0.35, `hsl(${hue} 100% 60%)`);
      glow.addColorStop(1, 'transparent');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(gx, gy, 20 + 70 * charge, 0, 7);
      c.fill();
      if (t < 300) return;
      // луч с этого края проходит по блокам из стороны в сторону и опускается к низу
      const p = (sweep * (1.5 + i * 0.12) + i * 0.17) % 1,
        tx = r.left + r.width * (side ? 1 - p : p);
      const ty = Math.min(
        floor,
        r.top + r.height * (0.35 + 0.62 * sweep) + Math.sin(t / 90 + i * 2) * r.height * 0.09 * (1 - sweep),
      );
      const ex = tx + (tx - gx) * 0.25,
        ey = ty + (ty - gy) * 0.25;
      for (const [width, color] of [
        [28, `hsla(${hue},100%,55%,.22)`],
        [11, `hsla(${hue},100%,60%,.7)`],
        [3, '#fff'],
      ] as const) {
        c.strokeStyle = color;
        c.lineWidth = width * (1 + Math.sin(t / 25 + i) * 0.2);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(gx, gy);
        c.lineTo(ex, ey);
        c.stroke();
      }
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(tx, ty, 9 + random(0, 6), 0, 7);
      c.fill();
    });
    e.timer += dt;
    if (t > 350 && e.timer > 70) {
      e.timer = 0;
      showExplosion(
        e,
        r.left + random(0, r.width),
        r.top + random(r.height * (0.4 + 0.5 * sweep), r.height),
        random(0.5, 1.1),
      );
    }
  }
  const after = t - e.hitAt;
  if (after >= 0 && after < 220 && !reducedMotion()) {
    c.fillStyle = `rgba(255,220,160,${0.6 * (1 - after / 220)})`;
    c.fillRect(0, 0, W, H);
  }
  c.globalCompositeOperation = 'source-over';
  drawExplosions(c, e, dt);
  drawTitle(c, 'СЕРИЯ ×5!', W, Math.max(70, r.top + r.height * 0.2), t, '#ffd166');
}
