/** радуга */
import type { Show } from '../../canvas/field/fx';
import { el, random } from '../../common/dom';
import { speaker } from '../../common/speaker';
import { boardRect } from '../../canvas/field/canvas';
import { fx } from '../../canvas/field/fx';
import { drawExplosions, shakeScreen, showExplosion, startShow } from './shows';
import type { Brush } from '../../canvas/pixi/brush';
import { markRepainted } from '../../canvas/pixi/repaint';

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
  speaker.play('rainbow');
}

// Переливы и лучи на весь экран рисуем вчетверо мельче и растягиваем: размытым краям чёткость не нужна,
// а точек в 16 раз меньше. CSS-фильтр на страницу здесь не вешать: с ним браузер каждый кадр красит её заново.
const RAYS_DETAIL = 0.25;
let raysCanvas: HTMLCanvasElement | null = null;

function paintRays(x: number, y: number, screenW: number, screenH: number, t: number) {
  raysCanvas ??= el('canvas');
  const W = Math.ceil(screenW * RAYS_DETAIL),
    H = Math.ceil(screenH * RAYS_DETAIL);
  if (raysCanvas.width !== W || raysCanvas.height !== H) Object.assign(raysCanvas, { width: W, height: H });
  const c = raysCanvas.getContext('2d')!,
    shift = t * 0.45,
    g = c.createLinearGradient(0, 0, W, H);
  c.clearRect(0, 0, W, H);
  for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `hsl(${(i * 60 + shift) % 360} 100% 55%)`);
  c.globalAlpha = 0.38;
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  // вращающиеся лучи из центра поля
  c.globalAlpha = 0.22;
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9 + t / 900;
    c.fillStyle = `hsl(${(i * 20 + shift) % 360} 100% 60%)`;
    c.beginPath();
    c.moveTo(x * W, y * H);
    c.arc(x * W, y * H, Math.hypot(W, H), a, a + 0.17);
    c.fill();
  }
  markRepainted(raysCanvas);
  return raysCanvas;
}

export function drawRainbow(c: Brush, e: Show, W: number, H: number, dt: number) {
  const r = boardRect(),
    t = rainbowTime(e.t),
    fade = Math.min(1, t / 150) * Math.min(1, (e.dur - e.t) / 400);
  c.globalAlpha = fade;
  c.drawImage(paintRays((r.left + r.width / 2) / W, (r.top + r.height / 2) / H, W, H, t), 0, 0, W, H);
  c.globalAlpha = 1;
  e.timer += dt;
  if (t < 2000 && e.timer > 90) {
    e.timer = 0;
    showExplosion(e, random(0, W), random(0, H), random(0.6, 1.4), random(0, 360));
  }
  drawExplosions(c, e, dt);
}
