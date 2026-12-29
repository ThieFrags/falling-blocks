/** живые картинки в интерфейсе */
import { useLayoutEffect } from 'react';

type Painter = (time: number) => void;

const painters = new Set<Painter>();

// Своего таймера у компонентов нет: рисовать зовёт игровой цикл, см. ui/boss-frame.
export const tickSprites = (time: number) => painters.forEach(paint => paint(time));

// Компонент обновляется редко, поэтому подписываемся заново после каждого обновления
// и сразу рисуем: холст не бывает пустым и не показывает прежний выбор.
export function useSprite(paint: Painter) {
  useLayoutEffect(() => {
    painters.add(paint);
    paint(performance.now());
    return () => void painters.delete(paint);
  });
}
