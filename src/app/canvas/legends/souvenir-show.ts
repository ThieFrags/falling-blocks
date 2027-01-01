/** что сделал сувенир или цвет: осколки, вода, вспышки. Одна картинка на всех легендарных боссов */
import type { Point } from '../../../domain/types';
import type { CommonEvent } from '../../../domain/arena/battle';
import { hexOf } from '../field/block';
import type { Brush } from '../pixi/brush';
import { drawFlash, drawShockwave } from './effects/impact';
import { type Spark, burst, drawSparks, tickSparks } from './effects/sparks';
import type { LegendView } from './legend-view';
import { addMotion, createMotions, motionsOf, tickMotions } from './motion';

export interface SouvenirShow {
  react: (event: CommonEvent) => void;
  tick: (dt: number) => void;
  draw: (c: Brush) => void;
}

const SPARK_GRAVITY = 420;
const MS = { flash: 360, wave: 420, rewind: 520 };
const COLORS = { filled: '#8ce4ff', dimmed: '#ffffff', wave: '#ffd166', rewind: '#9fd8ff' };

interface Flash {
  cells: Point[];
  color: string;
}

export function createSouvenirShow({ board: { x: left, y: top, cell }, size }: LegendView): SouvenirShow {
  const motions = createMotions(),
    sparks: Spark[] = [];
  const middle = ([x, y]: Point): Point => [left + (x + 0.5) * cell, top + (y + 0.5) * cell];
  const flash = (cells: Point[], color: string) =>
    addMotion<Flash>(motions, 'flash', MS.flash, { cells, color });

  return {
    react(event) {
      if (event.kind === 'dimmed') {
        flash(event.cells, COLORS.dimmed);
        for (const at of event.cells) burst(sparks, ...middle(at), ['#ffffff', '#ffe08a'], { count: 2 });
      }
      if (event.kind !== 'tool') return;
      const { tool, gone, filled } = event;
      for (const { x, y, look } of gone)
        burst(sparks, ...middle([x, y]), [hexOf(look), '#ffffff'], { count: 5, size: 6 });
      if (filled.length) flash(filled, COLORS.filled);
      if (tool === 'rewind') addMotion(motions, 'rewind', MS.rewind);
      if (tool !== 'tnt' || !gone.length) return;
      const mean = (axis: 'x' | 'y') => gone.reduce((sum, block) => sum + block[axis], 0) / gone.length;
      addMotion<Point>(motions, 'wave', MS.wave, middle([mean('x'), mean('y')]));
    },
    tick(dt) {
      tickMotions(motions, dt);
      tickSparks(sparks, dt, SPARK_GRAVITY);
    },
    draw(c) {
      for (const { data, t, ms } of motionsOf<Flash>(motions, 'flash')) {
        c.save();
        c.globalAlpha = 0.75 * (1 - t / ms);
        c.fillStyle = data.color;
        for (const [x, y] of data.cells) c.fillRect(left + x * cell, top + y * cell, cell, cell);
        c.restore();
      }
      for (const { data, t, ms } of motionsOf<Point>(motions, 'wave'))
        drawShockwave(c, ...data, cell * 4, t / ms, COLORS.wave);
      for (const { t, ms } of motionsOf(motions, 'rewind'))
        drawFlash(c, size.width, size.height, t / ms, COLORS.rewind);
      drawSparks(c, sparks);
    },
  };
}
