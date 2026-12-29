/** рисование в интерфейсе по кадрам */
import { useLayoutEffect } from 'react';

type Painter = (time: number) => void;

// Своих таймеров у компонентов нет: рисовать зовёт игровой цикл.
// Компонент обновляется редко, поэтому подписываемся заново после каждого обновления
// и сразу рисуем: холст не бывает пустым и не показывает прежний выбор.
function createPainters() {
  const painters = new Set<Painter>();
  return {
    tick: (time: number) => painters.forEach(paint => paint(time)),
    usePainter: (paint: Painter) =>
      useLayoutEffect(() => {
        painters.add(paint);
        paint(performance.now());
        return () => void painters.delete(paint);
      }),
  };
}

const frames = createPainters();
const sprites = createPainters();

// каждый кадр: то, что едет плавно. Меняем сам элемент через ref, React на каждом кадре не нужен
export const useFrame = frames.usePainter;

// 12 раз в секунду, как в старых играх: боссы и предметы
export const useSprite = sprites.usePainter;

const SPRITE_FRAME_MS = 80;
let lastSprite = 0;

export function tickPainters(time: number) {
  frames.tick(time);
  if (time - lastSprite < SPRITE_FRAME_MS) return;
  lastSprite = time;
  sprites.tick(time);
}
