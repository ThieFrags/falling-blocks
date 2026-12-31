/** неподвижные блоки поля одной картинкой: перерисовываем, только когда поле изменилось */
import { type ArenaField, blocksWhere, cellIndex } from '../../../../domain/arena/field';
import { drawBlock } from '../../field/block';
import type { Brush } from '../../pixi/brush';
import { markRepainted } from '../../pixi/repaint';

export interface BlockLayer {
  // hidden: клетки, которые сейчас рисует анимация
  draw: (c: Brush, field: ArenaField, cell: number, hidden?: Set<number>) => void;
}

export function createBlockLayer(): BlockLayer {
  const canvas = document.createElement('canvas');
  let painted = '';
  return {
    draw(c, field, cell, hidden) {
      const { a, b } = c.getTransform(),
        density = Math.round(Math.hypot(a, b) * 100) / 100, // поворот холста не повод перерисовывать
        blocks = blocksWhere(field, (_, x, y) => !hidden?.has(cellIndex(field, x, y)));
      if (!blocks.length) return;
      // переносим только занятую часть поля: пустота стоит столько же, сколько блоки
      const left = Math.min(...blocks.map(({ x }) => x)),
        top = Math.min(...blocks.map(({ y }) => y)),
        width = (Math.max(...blocks.map(({ x }) => x)) + 1 - left) * cell,
        height = (Math.max(...blocks.map(({ y }) => y)) + 1 - top) * cell,
        now = density + blocks.map(({ x, y, look }) => `${x},${y}${look}`).join();
      if (now !== painted) {
        painted = now;
        Object.assign(canvas, { width: Math.ceil(width * density), height: Math.ceil(height * density) });
        const own = canvas.getContext('2d')!;
        own.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        for (const { x, y, look } of blocks) drawBlock(own, x - left, y - top, look, cell);
        markRepainted(canvas);
      }
      c.drawImage(canvas, left * cell, top * cell, width, height);
    },
  };
}
