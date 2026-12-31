/** осколки блоков: сжимаются, разлетаются, часть засасывает обратно */
import { random } from '../../../common/dom';
import type { Point } from '../../../../domain/types';
import type { PlacedBlock } from '../../../../domain/arena/field';
import { hexOf } from '../../field/block';
import { easeIn, easeOut, portion } from '../motion';
import type { Brush } from '../../pixi/brush';

export interface Shard {
  from: Point; // в клетках
  way: Point; // куда улетит
  spin: number;
  size: number; // доля клетки
  color: string;
  returns: boolean;
}

const PIECES = 4; // осколков из блока

// speed: на сколько клеток разлетятся; returning: доля тех, кого утянет назад
export const createShatter = (
  blocks: PlacedBlock[],
  center: Point,
  { speed = 7, spin = 6, returning = 0 }: { speed?: number; spin?: number; returning?: number } = {},
): Shard[] =>
  blocks.flatMap(block =>
    Array.from({ length: PIECES }, (_, i): Shard => {
      const from: Point = [block.x + 0.25 + (i % 2) * 0.5, block.y + 0.25 + (i >> 1) * 0.5],
        angle = Math.atan2(from[1] - center[1], from[0] - center[0]) + random(-0.45, 0.45),
        far = speed * random(0.35, 1);
      return {
        from,
        way: [Math.cos(angle) * far, Math.sin(angle) * far],
        spin: random(-spin, spin),
        size: random(0.22, 0.5),
        color: hexOf(block.look),
        returns: random(0, 1) < returning,
      };
    }),
  );

export function drawShatter(c: Brush, shards: Shard[], center: Point, k: number, cell: number) {
  const away = easeOut(portion(k, 0, 0.75)),
    back = easeIn(portion(k, 0.45, 1));
  c.save();
  for (const { from, way, spin, size, color, returns } of shards) {
    const pull = returns ? back : 0,
      x = (from[0] + way[0] * away) * (1 - pull) + center[0] * pull,
      y = (from[1] + way[1] * away) * (1 - pull) + center[1] * pull,
      s = size * cell * (1 - pull * 0.8);
    c.globalAlpha = returns ? 1 : Math.min(1, (1 - k) * 2.5);
    c.save();
    c.translate(x * cell, y * cell);
    c.rotate(spin * away);
    c.fillStyle = color;
    c.fillRect(-s / 2, -s / 2, s, s);
    c.fillStyle = '#ffffff70';
    c.fillRect(-s / 2, -s / 2, s, s / 5);
    c.fillStyle = '#00000050';
    c.fillRect(-s / 2, s / 2 - s / 5, s, s / 5);
    c.restore();
  }
  c.restore();
}
