/** взрыв динамита */
import type { Cell } from '../../../domain/types';
import type { Show } from '../../canvas/field/fx';
import { random, reducedMotion } from '../../common/dom';
import { speaker } from '../../common/speaker';
import { hexOf } from '../../canvas/field/block';
import { CELL, boardRect } from '../../canvas/field/canvas';
import { addWave } from '../blasts';
import { fx } from '../../canvas/field/fx';
import { addBit, drawExplosions, shakeScreen, showExplosion, startShow } from './shows';
import type { Brush } from '../../canvas/pixi/brush';

const DYNAMITE_MS = 1700,
  SMOKE_MS = 900; // сколько растёт дымный гриб

// динамит: вспышка, столб огня, обломки разбитых блоков на весь экран и дымный гриб
export function dynamiteShow(cellX: number, cellY: number, colors: Cell[]) {
  const r = boardRect(),
    s = r.width / 10,
    x = r.left + (cellX + 0.5) * s,
    y = r.top + (cellY + 0.5) * s;
  startShow('dynamite', DYNAMITE_MS, 0, null, { x, y, s });
  const e = fx.shows[fx.shows.length - 1],
    few = reducedMotion();
  // обломки в цветах разбитых блоков
  for (const color of colors.length ? colors : ['#8b929c'])
    for (let i = 0; i < (few ? 3 : 12); i++) {
      const a = random(-Math.PI * 0.95, -Math.PI * 0.05),
        v = random(0.35, 1.25);
      addBit(e, x + random(-s, s), y + random(-s, s), Math.cos(a) * v, Math.sin(a) * v, {
        life: random(900, 1600),
        r: random(0.25, 0.6) * s,
        color: hexOf(color),
        g: 0.0016,
      });
    }
  // огонь во все стороны
  for (let i = 0; i < (few ? 20 : 170); i++) {
    const a = random(0, 6.29),
      v = random(0.1, 1.1);
    addBit(e, x, y, Math.cos(a) * v, Math.sin(a) * v - 0.1, {
      life: random(300, 1000),
      r: random(5, 20),
      color: `hsl(${random(8, 52)} 100% ${random(50, 78)}%)`,
      g: 0.0006,
    });
  }
  showExplosion(e, x, y, 5.5);
  addWave((cellX + 0.5) * CELL, (cellY + 0.5) * CELL, 16);
  shakeScreen(700, 18);
  speaker.play('boom');
}

export function drawDynamite(c: Brush, e: Show<'dynamite'>, W: number, H: number, dt: number) {
  const { x, y, s } = e.data,
    t = e.t,
    R = Math.hypot(W, H);
  c.fillStyle = `rgba(20,4,0,${0.18 * Math.min(1, t / 80) * Math.min(1, (e.dur - t) / 600)})`;
  c.fillRect(0, 0, W, H);
  // три ударные волны до краёв экрана
  for (let i = 0; i < 3; i++) {
    const k = (t - i * 130) / 700;
    if (k <= 0 || k >= 1) continue;
    c.strokeStyle = ['#fff6d8', '#ffb02e', '#ff5a1f'][i];
    c.globalAlpha = 1 - k;
    c.lineWidth = 34 * (1 - k) + 2;
    c.beginPath();
    c.arc(x, y, R * 0.75 * Math.sqrt(k), 0, 7);
    c.stroke();
  }
  c.globalAlpha = 1;
  e.timer += dt;
  if (e.timer > 28 && t < SMOKE_MS) {
    e.timer = 0;
    // ножка гриба поднимается вверх, шляпка расходится в стороны
    const up = Math.min(1, t / 700) * s * 7;
    for (let i = 0; i < 3; i++) {
      const cap = i > 0,
        hot = Math.random() < 0.4 * (1 - t / SMOKE_MS),
        shade = random(24, 50);
      addBit(
        e,
        x + random(-1, 1) * s * (cap ? 2.4 : 0.7),
        y - (cap ? up : random(0, up)),
        random(-0.08, 0.08) * (cap ? 2 : 1),
        random(-0.12, -0.03),
        {
          life: random(500, 1000),
          r: random(0.6, 1.3) * s,
          grow: 0.9,
          color: hot ? `hsl(${random(12, 40)} 100% 55%)` : `hsl(20 12% ${shade}%)`,
          g: -0.00004,
        },
      );
    }
    if (t < 520) showExplosion(e, x + random(-4, 4) * s, y + random(-4, 3) * s, random(0.9, 2));
  }
  drawExplosions(c, e, dt);
  if (t < 160 && !reducedMotion()) {
    c.fillStyle = `rgba(255,246,216,${0.7 * (1 - t / 160)})`;
    c.fillRect(0, 0, W, H);
  }
}
