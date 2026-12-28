/** система больших эффектов */
import type { Show, ShowData, ShowKind } from '../types';
import { run, fx, input, game } from '../core/state';
import { $, reducedMotion, random, stopAnimations, el } from '../core/utils';
import { drawActivePiece, drawGame } from '../render/board';
import { drawLaser } from './show-laser';
import { drawRainbow } from './show-rainbow';
import { drawDynamite } from './show-dynamite';
import { drawPickaxe } from './show-pickaxe';
import { drawTsunami } from './show-tsunami';
import { drawBossIntro, drawBossDeath } from './show-boss';
import { drawBanner, drawCart, drawBurst, drawRewind } from './show-run';

// Большие эффекты на весь экран. Игра идёт дальше и управление остаётся у игрока;
// останавливают её только шоу с пометкой blocking: выход и гибель босса.
// Шоу: { kind, dur, hitAt, onHit, data }; рисует его функция SHOW_PAINTERS[kind].
export const isFrozen = () => !!run.trivia || fx.shows.some(e => e.blocking);

export const boardRect = () => $('board').getBoundingClientRect();
export const shakeTargets = () => document.querySelectorAll('[data-shake]');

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
  const cv = $<HTMLCanvasElement>('epic');
  cv.getContext('2d')!.clearRect(0, 0, cv.width, cv.height);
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

export function drawTitle(
  c: CanvasRenderingContext2D,
  text: string,
  W: number,
  y: number,
  t: number,
  fill: string,
) {
  if (t > 1300) return; // заголовок не висит над полем
  const k = Math.min(1, t / 220) * Math.min(1, (1300 - t) / 300),
    size = Math.min(64, W / 8) * (1 + (1 - Math.min(1, t / 220)) * 1.6);
  c.save();
  c.globalAlpha = k;
  c.font = `900 ${size}px 'Pixelify Sans', system-ui`;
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

export function drawExplosions(c: CanvasRenderingContext2D, e: Show, dt: number) {
  for (const o of e.rings) {
    o.life -= dt;
    const k = 1 - Math.max(0, o.life) / o.max,
      r = 1 + 55 * o.size * Math.sqrt(k);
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

// фигура и её тень поверх любых взрывов: игрок всегда видит, чем управляет
export function drawPieceOnTop(c: CanvasRenderingContext2D) {
  const r = boardRect();
  c.save();
  c.translate(r.left, r.top);
  c.scale(r.width / 300, r.width / 300);
  c.beginPath();
  c.rect(0, 0, 300, 600);
  c.clip();
  drawActivePiece(c);
  c.restore();
}

export function tickShows() {
  if (!fx.shows.length) return;
  const cv = $<HTMLCanvasElement>('epic'),
    c = cv.getContext('2d')!,
    W = innerWidth,
    H = innerHeight; // без учёта плотности экрана: эффектам нужна плавность, а не чёткость
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  c.clearRect(0, 0, W, H);
  for (const e of [...fx.shows]) {
    if (e.blocking && game.state === 'pause') {
      e.start = performance.now() - e.t; // на паузе плашки и выход босса ждут
      continue;
    }
    const t = performance.now() - e.start,
      dt = Math.min(100, t - e.t); // длительность по часам, даже если кадры медленные
    e.t = t;
    if (!e.done && e.t >= e.hitAt) {
      e.done = true;
      if (game.state !== 'over' || e.blocking) e.onHit?.(e);
    }
    (SHOW_PAINTERS[e.kind as ShowKind] as ShowPainter<ShowKind>)(c, e, W, H, dt);
    if (e.t < e.dur) continue;
    fx.shows = fx.shows.filter(o => o !== e);
    e.onEnd?.();
  }
  if (!isFrozen() && ['play', 'quiz'].includes(game.state)) drawPieceOnTop(c);
  if (!fx.shows.length) {
    c.clearRect(0, 0, W, H);
    drawGame();
  }
}

type ShowPainter<K extends ShowKind> = (
  c: CanvasRenderingContext2D,
  show: Show<K>,
  W: number,
  H: number,
  dt: number,
) => void;
export const SHOW_PAINTERS: { [K in ShowKind]: ShowPainter<K> } = {
  laser: drawLaser,
  rainbow: drawRainbow,
  dynamite: drawDynamite,
  pickaxe: drawPickaxe,
  tsunami: drawTsunami,
  bossIntro: drawBossIntro,
  banner: drawBanner,
  cart: drawCart,
  burst: drawBurst,
  rewind: drawRewind,
  bossDeath: drawBossDeath,
};
