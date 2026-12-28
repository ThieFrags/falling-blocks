/** плашки, вагонетка, отмотка */
import type { Show } from '../types';
import { THEMES } from '../config/themes';
import { audio, game } from '../core/state';
import { bigBoom } from '../audio/effects';
import { hiss, tone } from '../audio/synth';
import { boardRect } from '../render/canvas';
import { random } from '../render/dom';
import { icon } from '../render/icons';
import { addBit, drawExplosions, drawTitle, shakeScreen, showExplosion, startShow } from './shows';

// Плашка между комнатами: останавливает игру на секунду и передаёт ход дальше.
export function bannerShow(title: string, text: string, next: () => void) {
  const e = startShow('banner', 1500, 0, null, { title, text }, true);
  e.onEnd = next;
}

export function drawBanner(c: CanvasRenderingContext2D, e: Show<'banner'>, W: number, H: number) {
  const { title, text } = e.data,
    t = e.t,
    open = Math.min(1, t / 180) * Math.min(1, (e.dur - t) / 180),
    half = 78 * open,
    y = H * 0.44,
    accent = THEMES[game.theme].accent;
  c.fillStyle = `rgba(6,4,14,${0.55 * open})`;
  c.fillRect(0, 0, W, H);
  c.fillStyle = THEMES[game.theme].well;
  c.fillRect(0, y - half, W, half * 2);
  c.fillStyle = accent;
  c.fillRect(0, y - half - 6, W, 6);
  c.fillRect(0, y + half, W, 6);
  if (open < 1 && t > 200) return;
  drawTitle(c, title, W, y - 16, Math.min(900, t), accent);
  c.font = "500 19px 'Golos Text', system-ui";
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  // длинный текст в две строки
  const words = text.split(' '),
    lines = [''];
  for (const w of words) {
    if (c.measureText(lines[lines.length - 1] + w).width > W - 40) lines.push('');
    lines[lines.length - 1] += w + ' ';
  }
  lines.forEach((line, i) => c.fillText(line.trim(), W / 2, y + 36 + i * 23 - (lines.length - 1) * 6));
}

// вагонетка с динамитом проезжает по нижним рядам
export function cartShow(rows: number[], burn: () => void) {
  startShow(
    'cart',
    1100,
    800,
    e => {
      const r = boardRect();
      for (let i = 0; i < 7; i++)
        showExplosion(e, r.left + (r.width * (i + 0.5)) / 7, r.bottom - r.width / 10, 1.7);
      shakeScreen(500, 12);
      bigBoom();
      burn();
    },
    { rows, sprite: icon('cart'), tnt: icon('dynamite') },
  );
  if (audio.ctx)
    for (let k = 0; k < 9; k++) hiss(audio.ctx.currentTime + k * 0.09, 3000, 0.4, 0.03, audio.sfxBus);
}

export function drawCart(c: CanvasRenderingContext2D, e: Show<'cart'>, W: number, H: number, dt: number) {
  const r = boardRect(),
    s = r.width / 10,
    k = Math.min(1, e.t / 800),
    x = r.left - s * 2 + (r.width + s * 2) * k,
    y = r.bottom - s * 2.4 + (Math.floor(e.t / 60) % 2) * 2;
  if (!e.done) {
    c.imageSmoothingEnabled = false;
    c.drawImage(e.data.tnt, x + s * 0.5, y - s * 1.1, s * 1.5, s * 1.5);
    c.drawImage(e.data.sprite, x, y, s * 2.5, s * 2.5);
    e.timer += dt;
    if (e.timer > 25) {
      e.timer = 0;
      addBit(e, x, y + s * 2.2, random(-0.4, -0.05), random(-0.4, 0), {
        life: 350,
        r: random(3, 8),
        color: Math.random() < 0.5 ? '#ffd166' : '#ffffff',
      });
    }
  }
  drawExplosions(c, e, dt);
}

// короткий взрыв в точке поля
export function blockFx(cellX: number, cellY: number, size: number) {
  const e = startShow('burst', 700, 0, null),
    r = boardRect(),
    s = r.width / 10;
  showExplosion(e, r.left + cellX * s, r.top + cellY * s, size);
  shakeScreen(200, 5);
}

export function drawBurst(c: CanvasRenderingContext2D, e: Show, W: number, H: number, dt: number) {
  drawExplosions(c, e, dt);
}

// время назад: полосы бегут снизу вверх
export function rewindFx() {
  startShow('rewind', 700, 0, null);
  if (audio.ctx)
    [900, 700, 520, 380].forEach((f, k) =>
      tone(audio.ctx!.currentTime + k * 0.08, f, 'square', 0.25, 0.09, f * 1.7, audio.sfxBus),
    );
}

export function drawRewind(c: CanvasRenderingContext2D, e: Show) {
  const r = boardRect(),
    k = e.t / e.dur;
  c.globalAlpha = 0.5 * (1 - k);
  c.fillStyle = '#7dd3ff';
  for (let i = 0; i < 9; i++)
    c.fillRect(r.left, r.top + ((((i / 9 - k * 2) % 1) + 1) % 1) * r.height, r.width, 7);
  c.globalAlpha = 1;
}
