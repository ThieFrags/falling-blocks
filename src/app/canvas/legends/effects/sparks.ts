/** искры и осколки: летят, падают или тянутся к точке */
import { random } from '../../../common/dom';
import type { Brush } from '../../pixi/brush';

export interface Spark {
  x: number;
  y: number;
  vx: number; // точек в секунду
  vy: number;
  size: number;
  color: string;
  life: number; // мс до исчезновения
  max: number;
}

export interface SparkPull {
  x: number;
  y: number;
  force: number; // точек в секунду за секунду, к точке; отрицательная сила отталкивает
}

const MAX_SPARKS = 420; // больше не видно, а кадр становится дольше

export function burst(
  sparks: Spark[],
  x: number,
  y: number,
  colors: string[],
  {
    count = 14,
    speed = 180,
    size = 4,
    life = 600,
  }: Partial<Record<'count' | 'speed' | 'size' | 'life', number>> = {},
) {
  for (let i = 0; i < count && sparks.length < MAX_SPARKS; i++) {
    const angle = random(0, Math.PI * 2),
      v = random(speed * 0.3, speed),
      max = random(life * 0.5, life);
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      size: random(size * 0.5, size),
      color: colors[Math.floor(random(0, colors.length))],
      life: max,
      max,
    });
  }
}

export function tickSparks(sparks: Spark[], dt: number, gravity = 0, pull?: SparkPull) {
  const s = dt / 1000;
  for (let i = sparks.length - 1; i >= 0; i--) {
    const spark = sparks[i];
    spark.life -= dt;
    if (spark.life <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    spark.vy += gravity * s;
    if (pull) {
      const dx = pull.x - spark.x,
        dy = pull.y - spark.y,
        far = Math.hypot(dx, dy) || 1;
      spark.vx += (dx / far) * pull.force * s;
      spark.vy += (dy / far) * pull.force * s;
    }
    spark.x += spark.vx * s;
    spark.y += spark.vy * s;
  }
}

// квадратные, как всё в игре
export function drawSparks(c: Brush, sparks: Spark[]) {
  c.save();
  for (const { x, y, size, color, life, max } of sparks) {
    c.globalAlpha = Math.min(1, (life / max) * 1.6);
    c.fillStyle = color;
    c.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
  }
  c.restore();
}
