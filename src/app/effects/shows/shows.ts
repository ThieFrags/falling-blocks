/** система больших эффектов */
import type { Ring, Show, ShowData, ShowKind } from '../../canvas/field/fx';
import { input } from '../../../domain/state/state';
import { $, el, random, reducedMotion, stopAnimations } from '../../common/dom';
import { DISPLAY_FONT } from '../../common/fonts';
import { fx } from '../../canvas/field/fx';
import type { Brush } from '../../canvas/pixi/brush';
import { spotSprite } from '../../canvas/field/particles';
import { clearCanvas, graphics } from '../../canvas/pixi/page-canvas';

// Большие эффекты на весь экран. Игра идёт дальше и управление остаётся у игрока;
// останавливают её только шоу с пометкой blocking: плашки, знак «STOP», выход и гибель босса.
// Шоу: { kind, dur, hitAt, onHit, data }; рисует его функция SHOW_PAINTERS[kind] из effects/stage.
const shakeTargets = () => document.querySelectorAll('[data-shake]');

export function shakeScreen(ms: number, power: number) {
  if (reducedMotion()) return;
  const n = Math.round(ms / 40);
  const frames = Array.from({ length: n }, (_, i) => {
    const k = power * Math.min(1, (n - i) / (n * 0.35));
    return {
      transform: `translate(${random(-k, k)}px,${random(-k, k)}px) rotate(${random(-k, k) / 14}deg)`,
    };
  });
  frames.push({ transform: 'none' });
  for (const e of shakeTargets()) e.animate(frames, { duration: ms });
}

export function flashScreen(opacity: number, ms: number) {
  $('flash').animate([{ opacity: 0 }, { opacity, offset: 0.15 }, { opacity: 0 }], {
    duration: ms,
    easing: 'ease-out',
  });
}

export function startShow<K extends ShowKind>(
  kind: K,
  dur: number,
  hitAt: number,
  onHit: ((e: Show<K>) => void) | null,
  data = {} as ShowData[K],
  blocking = false,
) {
  if (blocking) {
    input.dirs = [];
    input.soft = false;
  }
  const start = performance.now();
  const show: Show<K> = {
    kind,
    dur,
    hitAt,
    onHit: onHit ?? undefined,
    data,
    blocking,
    start,
    t: 0,
    done: false,
    bits: [],
    rings: [],
    timer: 0,
  };
  fx.shows.push(show as unknown as Show); // вид потерян, но рисует его всегда SHOW_PAINTERS[kind]
  return show;
}

export function clearShows() {
  fx.shows = [];
  fx.rainbowUntil = 0;
  fx.stone = null;
  fx.returned = null;
  fx.box = null;
  clearCanvas($<HTMLCanvasElement>('epic'));
  shakeTargets().forEach(stopAnimations);
}

// огненный шар рисуем один раз и переиспользуем: так шоу не тормозит
export let fireball: HTMLCanvasElement | null = null;
export function fireballSprite() {
  if (fireball) return fireball;
  fireball = el('canvas');
  fireball.width = fireball.height = 128;
  const c = fireball.getContext('2d')!,
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.35, '#ffd166');
  g.addColorStop(0.7, '#ff5a1f');
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return fireball;
}

// огненный шар, кольцо ударной волны и осколки
export function showExplosion(e: Show, x: number, y: number, size: number, hue?: number) {
  e.rings.push({ x, y, life: 520, max: 520, size });
  const n = reducedMotion() ? 6 : Math.round(14 * size);
  for (let i = 0; i < n; i++) {
    const a = random(0, 6.29),
      v = random(0.1, 0.75) * size;
    addBit(e, x, y, Math.cos(a) * v, Math.sin(a) * v - 0.15, {
      life: random(350, 900),
      r: random(3, 9) * Math.min(size, 1.6),
      color: `hsl(${hue ?? random(5, 50)} 100% 62%)`,
    });
  }
}

// квадратный осколок; g: притяжение, отрицательное поднимает дым вверх
export function addBit(
  e: Show,
  x: number,
  y: number,
  vx: number,
  vy: number,
  { life = 700, r = 6, color = '#fff', g = 0.0011, grow = 0 } = {},
) {
  e.bits.push({ x, y, vx, vy, life, max: life, r, color, g, grow });
}

const TITLE_MS = 1300, // заголовок целиком, появление и исчезновение
  TITLE_IN_MS = 220,
  TITLE_OUT_MS = 300;

export function drawTitle(c: Brush, text: string, W: number, y: number, t: number, fill: string) {
  if (t > TITLE_MS) return; // заголовок не висит над полем
  const k = Math.min(1, t / TITLE_IN_MS) * Math.min(1, (TITLE_MS - t) / TITLE_OUT_MS),
    size = Math.min(64, W / 8) * (1 + (1 - Math.min(1, t / TITLE_IN_MS)) * 1.6);
  c.save();
  c.globalAlpha = k;
  c.font = `900 ${size}px ${DISPLAY_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const wide = c.measureText(text).width;
  if (wide > W - 28) c.font = c.font.replace(/[\d.]+px/, (size * (W - 28)) / wide + 'px'); // длинные имена на телефоне
  c.lineWidth = 8;
  c.strokeStyle = '#000c';
  c.strokeText(text, W / 2, y);
  c.fillStyle = fill;
  c.fillText(text, W / 2, y);
  c.restore();
}

// длинный текст строками не шире width; шрифт холсту уже задан
export function wrapText(c: Brush, text: string, width: number) {
  const lines = [''];
  for (const word of text.split(' ')) {
    if (c.measureText(lines[lines.length - 1] + word).width > width) lines.push('');
    lines[lines.length - 1] += word + ' ';
  }
  return lines.map(line => line.trim());
}

// свет вокруг взрыва и дым, который остаётся после него
function drawBlastLight(c: Brush, { x, y, size }: Ring, k: number) {
  const [light, smoke] = [150 * size * (0.5 + k), 70 * size * (0.4 + k)];
  c.globalAlpha = 0.32 * k * (1 - k) * 4;
  c.drawImage(spotSprite('40,34,40'), x - smoke, y - 60 * size * k - smoke, smoke * 2, smoke * 2);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.4 * (1 - k) ** 2;
  c.drawImage(spotSprite('255,150,60'), x - light, y - light, light * 2, light * 2);
  c.globalCompositeOperation = 'source-over';
}

export function drawExplosions(c: Brush, e: Show, dt: number) {
  for (const o of e.rings) {
    o.life -= dt;
    const k = 1 - Math.max(0, o.life) / o.max,
      r = 1 + 55 * o.size * Math.sqrt(k);
    if (graphics.isOnGpu) drawBlastLight(c, o, k);
    c.globalAlpha = Math.max(0, o.life / o.max);
    c.drawImage(fireballSprite(), o.x - r, o.y - r, r * 2, r * 2);
    c.strokeStyle = '#ffe8b0';
    c.lineWidth = 4 * (1 - k) + 1;
    c.beginPath();
    c.arc(o.x, o.y, 110 * o.size * k, 0, 7);
    c.stroke();
  }
  for (const b of e.bits) {
    b.life -= dt;
    if (b.life <= 0) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += b.g * dt;
    const k = b.life / b.max,
      r = b.r * (1 + b.grow * (1 - k));
    c.globalAlpha = Math.min(1, k * 1.6);
    c.fillStyle = b.color;
    c.fillRect(b.x - r / 2, b.y - r / 2, r, r);
  }
  c.globalAlpha = 1;
  e.rings = e.rings.filter(o => o.life > 0);
  e.bits = e.bits.filter(b => b.life > 0);
}
