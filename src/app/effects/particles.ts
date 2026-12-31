/** искры внутри поля */
import type { Matrix, Point } from '../../domain/types';
import { game } from '../../domain/state/state';
import { $, random, reducedMotion, rgb } from '../common/dom';
import { hexOf } from '../canvas/field/block';
import { fx } from '../canvas/field/fx';
import { graphics } from '../canvas/pixi/page-canvas';

// поле дрожит вместе со слоем света над ним
function shakeField(frames: Keyframe[], options: KeyframeAnimationOptions) {
  for (const id of ['board', 'glow']) $(id).animate(frames, options);
}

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
    shakeField(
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

// на видеокарте искр меньше: рядом летят осколки из effects/blasts, и сплошной белый их бы закрыл
const ROW_SPARKS = 28,
  ROW_SPARKS_ON_GPU = 9;

// большой взрыв собранных рядов
export function rowsFx(rows: number[]) {
  const count = graphics.isOnGpu ? ROW_SPARKS_ON_GPU : ROW_SPARKS;
  for (const y of rows) {
    const py = y * 30 + 15;
    for (let x = 0; x < 10; x++)
      for (let k = 0; k < count; k++) {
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
    const [places, size] = graphics.isOnGpu ? [[150], 1] : [[50, 150, 250], 1.7];
    for (const px of places) fx.particles.push({ flash: true, px, py, life: 550, max: 550, size });
  }
  if (!reducedMotion()) {
    const d = 10 + rows.length * 4;
    shakeField(
      Array.from({ length: 12 }, (_, i) => {
        const a = i < 11 ? d * (1 - i / 11) : 0;
        return { transform: `translate(${i % 2 ? a : -a}px,${i % 3 ? -a * 0.7 : a * 0.7}px)` };
      }),
      { duration: 550 + rows.length * 100 },
    );
  }
}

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
