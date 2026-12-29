/** полоска: заполнена на percent; обновляется сама, не трогая панель вокруг */
import { useGameState } from '../hooks/use-game-state';

export function Bar({ id, percent }: { id: string; percent: () => number }) {
  const width = useGameState(() => Math.round(percent() * 10) / 10);
  return <i id={id} style={{ width: `${width}%` }} />;
}
