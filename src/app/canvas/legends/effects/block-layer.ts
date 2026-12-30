/** неподвижные блоки поля одной картинкой: перерисовываем, только когда поле изменилось */
import type { ArenaField } from '../../../../domain/arena/field';
import { cellIndex } from '../../../../domain/arena/field';
import { drawBlock } from '../../field/block';

export interface BlockLayer {
  // hidden: клетки, которые сейчас рисует анимация
  draw: (c: CanvasRenderingContext2D, field: ArenaField, cell: number, hidden?: Set<number>) => void;
}

export function createBlockLayer(): BlockLayer {
  const canvas = document.createElement('canvas');
  let painted = '';
  return {
    draw(c, field, cell, hidden) {
      const { a, b } = c.getTransform(),
        density = Math.round(Math.hypot(a, b) * 100) / 100, // поворот холста не повод перерисовывать
        [width, height] = [field.width * cell, field.height * cell];
      let now = `${density}`;
      field.blocks.forEach((row, y) =>
        row.forEach((block, x) => {
          now += block && !hidden?.has(cellIndex(field, x, y)) ? block.look : '.';
        }),
      );
      if (now !== painted) {
        painted = now;
        Object.assign(canvas, { width: Math.round(width * density), height: Math.round(height * density) });
        const own = canvas.getContext('2d')!;
        own.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        field.blocks.forEach((row, y) =>
          row.forEach((block, x) => {
            if (block && !hidden?.has(cellIndex(field, x, y))) drawBlock(own, x, y, block.look, cell);
          }),
        );
      }
      c.drawImage(canvas, 0, 0, width, height);
    },
  };
}
