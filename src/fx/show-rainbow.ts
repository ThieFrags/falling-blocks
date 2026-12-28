/** радуга */
import type { Show } from '../types';
import { audio, fx } from '../core/state';
import { noteToHz, tone } from '../audio/synth';
import { boardRect } from '../render/canvas';
import { random, reducedMotion } from '../render/dom';
import { drawExplosions, drawTitle, shakeScreen, shakeTargets, showExplosion, startShow } from './shows';

// радужная клетка в собранном ряду: на пару секунд всё становится радужным
export const RAINBOW_HALF = 1100, // первая половина в обычном темпе, вторая быстрее
  RAINBOW_BOOST = 1.7,
  RAINBOW_MS = RAINBOW_HALF + RAINBOW_HALF / RAINBOW_BOOST;
export const rainbowTime = (t: number) =>
  t < RAINBOW_HALF ? t : RAINBOW_HALF + (t - RAINBOW_HALF) * RAINBOW_BOOST;

export function rainbowShow() {
  startShow('rainbow', RAINBOW_MS, 0, null);
  fx.rainbowUntil = performance.now() + RAINBOW_MS;
  shakeScreen(700, 9);
  if (!reducedMotion())
    for (const e of shakeTargets())
      e.animate(
        [
          { filter: 'hue-rotate(0deg) saturate(1.8)' },
          { filter: 'hue-rotate(360deg) saturate(1.8)', offset: RAINBOW_HALF / RAINBOW_MS },
          { filter: 'hue-rotate(720deg) saturate(1.8)' },
        ],
        { duration: RAINBOW_MS },
      );
  if (audio.ctx)
    [72, 76, 79, 84, 88, 91, 96].forEach((n, i) =>
      tone(audio.ctx!.currentTime + 0.05 + i * 0.09, noteToHz(n), 'triangle', 0.4, 0.35, 0, audio.sfxBus),
    );
}

export function drawRainbow(c: CanvasRenderingContext2D, e: Show, W: number, H: number, dt: number) {
  const r = boardRect(),
    t = rainbowTime(e.t),
    fade = Math.min(1, t / 150) * Math.min(1, (e.dur - e.t) / 400);
  const shift = t * 0.45,
    g = c.createLinearGradient(0, 0, W, H);
  for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `hsl(${(i * 60 + shift) % 360} 100% 55%)`);
  c.globalAlpha = 0.38 * fade;
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // вращающиеся лучи из центра поля
  const x = r.left + r.width / 2,
    y = r.top + r.height / 2,
    R = Math.hypot(W, H);
  c.globalAlpha = 0.22 * fade;
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9 + t / 900;
    c.fillStyle = `hsl(${(i * 20 + shift) % 360} 100% 60%)`;
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, R, a, a + 0.17);
    c.fill();
  }
  c.globalAlpha = 1;
  e.timer += dt;
  if (t < 2000 && e.timer > 90) {
    e.timer = 0;
    showExplosion(e, random(0, W), random(0, H), random(0.6, 1.4), random(0, 360));
  }
  drawExplosions(c, e, dt);
  drawTitle(c, 'РАДУГА!', W, Math.max(70, r.top + r.height * 0.2), t, `hsl(${shift % 360} 100% 65%)`);
}
