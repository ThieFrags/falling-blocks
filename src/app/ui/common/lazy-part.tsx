/** экраны и окна, код которых загружается отдельно */
import { useEffect } from 'react';
import type { ComponentType } from 'react';
import { notifyUi, useGameState } from '../hooks/use-game-state';

const loaders: (() => Promise<void>)[] = [];

// React.lazy прячет место на 300 мс, даже если код уже скачан. Здесь готовая часть появляется сразу,
// а недокачанная сама встаёт на место, как только придёт.
export function lazyPart<Props extends object>(load: () => Promise<ComponentType<Props>>) {
  let Part: ComponentType<Props> | null = null;
  const ensure = async () => {
    if (Part) return;
    Part = await load();
    notifyUi();
  };
  loaders.push(ensure);

  return function LazyPart(props: Props) {
    const Ready = useGameState(() => Part);
    useEffect(() => {
      ensure().catch(() => {}); // заранее не загрузилось: пробуем ещё раз, когда понадобилось
    }, []);
    return Ready && <Ready {...props} />;
  };
}

// Зовём, когда меню уже на экране: пока игрок выбирает режим, остальное успевает загрузиться.
export const loadParts = () => Promise.allSettled(loaders.map(load => load()));
