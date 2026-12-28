/** искры внутри поля */
import type { Cell, Matrix, Point } from '../types';
import { fx, game } from '../core/state';
import { random, reducedMotion, $, rgb } from '../core/utils';
import { isColor } from '../config/rules';
import { DEBRIS } from '../render/block';

// Огонь и искры внутри поля. Частица: { px, py, vx, vy, life, max, r, g, col } или вспышка { flash }.
// огненный след по пути падения и взрыв в точке удара
export function dropFx(m: Matrix, x: number, from: number, to: number) {
  const add = (px: number, py: number, vx: number, vy: number, life: number, r: number, g: number) =>
    fx.particles.push({ px, py, vx, vy, life, max: life, r, g });
  m[0].forEach((_, i) => {
    let low = -1;
    m.forEach((r, j) => {
      if (r[i]) low = j;
    });
    if (low < 0) return;
    const cx = (x + i) * 30 + 15;
    for (let y = from; y <= to; y += 0.5)
      add(
        cx + random(-12, 12),
        (y + low) * 30 + random(0, 30),
        random(-0.02, 0.02),
        random(-0.12, -0.03),
        random(200, 500),
        random(5, 11),
        0,
      );
    const by = (to + low + 1) * 30;
    for (let k = 0; k < 22; k++)
      add(
        cx + random(-10, 10),
        by,
        random(-0.3, 0.3),
        random(-0.4, 0.05),
        random(350, 800),
        random(3, 9),
        0.0008,
      );
  });
  fx.particles.push({
    flash: true,
    px: (x + m[0].length / 2) * 30,
    py: (to + m.length) * 30,
    life: 300,
    max: 300,
  });
  if (!reducedMotion())
    $('board').animate(
      [
        { transform: 'translate(0,0)' },
        { transform: 'translate(-5px,7px)' },
        { transform: 'translate(5px,-3px)' },
        { transform: 'translate(-3px,2px)' },
        { transform: 'translate(0,0)' },
      ],
      { duration: 260 },
    );
}

// большой взрыв собранных рядов
export function rowsFx(rows: number[]) {
  for (const y of rows) {
    const py = y * 30 + 15;
    for (let x = 0; x < 10; x++)
      for (let k = 0; k < 28; k++) {
        const life = random(500, 1300);
        fx.particles.push({
          px: x * 30 + random(0, 30),
          py: py + random(-12, 12),
          vx: random(-0.45, 0.45),
          vy: random(-0.65, 0.25),
          life,
          max: life,
          r: random(6, 18),
          g: 0.0009,
        });
      }
    for (const px of [50, 150, 250])
      fx.particles.push({ flash: true, px, py, life: 550, max: 550, size: 1.7 });
  }
  if (!reducedMotion()) {
    const d = 10 + rows.length * 4;
    $('board').animate(
      Array.from({ length: 12 }, (_, i) => {
        const a = i < 11 ? d * (1 - i / 11) : 0;
        return { transform: `translate(${i % 2 ? a : -a}px,${i % 3 ? -a * 0.7 : a * 0.7}px)` };
      }),
      { duration: 550 + rows.length * 100 },
    );
  }
}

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

export const hexOf = (c: Cell) =>
  isColor(c) ? c : c === 'water' ? '#4a9cff' : (DEBRIS[c ?? '']?.[0] ?? '#ffffff');

export function cellsFx(cells: Point[]) {
  for (const [x, y] of cells)
    for (let k = 0; k < 9; k++) {
      const life = random(350, 850);
      fx.particles.push({
        px: x * 30 + 15,
        py: y * 30 + 15,
        vx: random(-0.3, 0.3),
        vy: random(-0.35, 0.15),
        life,
        max: life,
        r: random(4, 10),
        g: 0.0009,
        col: rgb(hexOf(game.grid[y]?.[x] || '')),
      });
    }
}

export function tickParticles(dt: number) {
  for (const p of fx.particles) {
    p.life -= dt;
    if (p.flash) continue;
    p.px += p.vx * dt;
    p.py += p.vy * dt;
    p.vy += p.g * dt;
  }
  fx.particles = fx.particles.filter(p => p.life > 0);
}
