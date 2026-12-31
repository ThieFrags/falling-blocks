/** искривлённая сетка: линии проседают к тяжёлым точкам */
import type { Point } from '../../../../domain/types';
import type { Brush } from '../../pixi/brush';

// всё в клетках
export interface Mass {
  x: number;
  y: number;
  reach: number; // дальше сетка ровная
  pull: number; // на сколько клеток просела у самого центра; меньше нуля: вспучилась
  twist?: number; // закрутка у центра, в радианах
}

const STEPS_PER_CELL = 1;

export function bendPoint([x, y]: Point, masses: Mass[]): Point {
  let [bentX, bentY] = [x, y];
  for (const mass of masses) {
    const dx = x - mass.x,
      dy = y - mass.y,
      far = Math.hypot(dx, dy);
    if (far >= mass.reach || far < 0.01) continue;
    const near = (1 - far / mass.reach) ** 1.5,
      left = Math.max(0.15, 1 - (mass.pull * near) / far),
      angle = (mass.twist ?? 0) * near * near,
      [cos, sin] = [Math.cos(angle) * left, Math.sin(angle) * left];
    bentX += dx * cos - dy * sin - dx;
    bentY += dx * sin + dy * cos - dy;
  }
  return [bentX, bentY];
}

export function drawBentGrid(
  c: Brush,
  { width, height, cell }: { width: number; height: number; cell: number },
  masses: Mass[],
  color: string,
) {
  const path = (count: number, at: (i: number) => Point) => {
    for (let i = 0; i <= count * STEPS_PER_CELL; i++) {
      const [x, y] = bendPoint(at(i / STEPS_PER_CELL), masses);
      if (i) c.lineTo(x * cell, y * cell);
      else c.moveTo(x * cell, y * cell);
    }
  };
  c.strokeStyle = color;
  c.lineWidth = 1;
  c.beginPath();
  for (let x = 1; x < width; x++) path(height, i => [x, i]);
  for (let y = 1; y < height; y++) path(width, i => [i, y]);
  c.stroke();
}
