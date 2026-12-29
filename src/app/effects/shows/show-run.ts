/** плашки, вагонетка, отмотка */
import type { Show } from '../../canvas/field/fx';
import { game } from '../../../domain/state/state';
import { random } from '../../common/dom';
import { TEXT_FONT } from '../../common/fonts';
import { speaker } from '../../common/speaker';
import { boardRect } from '../../canvas/field/canvas';
import { icon } from '../../canvas/sprites/icons';
import { THEMES } from '../../canvas/scenery/themes';
import { addBit, drawExplosions, drawTitle, shakeScreen, showExplosion, startShow } from './shows';

const BANNER_MS = 1500,
  CART_MS = 1100,
  CART_BLAST_AT = 800, // вагонетка доехала
  BURST_MS = 700,
  REWIND_MS = 700;

// Плашка между комнатами: останавливает игру на BANNER_MS и передаёт ход дальше.
export function bannerShow(title: string, text: string, next: () => void) {
  const e = startShow('banner', BANNER_MS, 0, null, { title, text }, true);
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
  c.font = `500 19px ${TEXT_FONT}`;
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
    CART_MS,
    CART_BLAST_AT,
    e => {
      const r = boardRect();
      for (let i = 0; i < 7; i++)
        showExplosion(e, r.left + (r.width * (i + 0.5)) / 7, r.bottom - r.width / 10, 1.7);
      shakeScreen(500, 12);
      speaker.play('boom');
      burn();
    },
    { rows, sprite: icon('cart'), tnt: icon('dynamite') },
  );
  speaker.play('cart');
}

export function drawCart(c: CanvasRenderingContext2D, e: Show<'cart'>, W: number, H: number, dt: number) {
  const r = boardRect(),
    s = r.width / 10,
    k = Math.min(1, e.t / CART_BLAST_AT),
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
  const e = startShow('burst', BURST_MS, 0, null),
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
  startShow('rewind', REWIND_MS, 0, null);
  speaker.play('rewind');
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
