/** осколки: каждый блок лопается на четыре куска, они отлетают от точки удара и падают */
import type { Point } from '../../../../domain/types';
import type { PlacedBlock } from '../../../../domain/arena/field';
import { reducedMotion } from '../../../common/dom';
import { drawBlock } from '../../field/block';
import { easeIn, easeOut, portion } from '../motion';
import type { Brush } from '../../pixi/brush';

const FLY = 62; // на сколько точек отлетает
const FALL = 120;

// from: откуда ударили, в точках поля; k: ход от 0 до 1
export function drawShards(c: Brush, blocks: PlacedBlock[], cell: number, [fromX, fromY]: Point, k: number) {
  const half = cell / 2,
    isCalm = reducedMotion(), // без полёта: трещина крестом и исчезает
    fly = isCalm ? 0 : easeOut(k),
    fall = isCalm ? 0 : easeIn(k);
  c.save();
  c.globalAlpha *= 1 - portion(k, 0.55, 1);
  for (const { x, y, look } of blocks) {
    const middleX = (x + 0.5) * cell,
      middleY = (y + 0.5) * cell,
      far = Math.hypot(middleX - fromX, middleY - fromY) || 1;
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        c.save();
        c.translate(
          middleX + sx * (half / 2 + 2) + (((middleX - fromX) / far) * FLY + sx * 16) * fly,
          middleY + sy * (half / 2 + 2) + (((middleY - fromY) / far) * FLY + sy * 14) * fly + FALL * fall,
        );
        c.rotate(fly * (sx + sy * 0.6) * 1.8);
        drawBlock(c, -0.5, -0.5, look, half);
        c.restore();
      }
  }
  c.restore();
}
