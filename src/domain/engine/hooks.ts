/** точки расширения движка: где в ход фигуры вмешиваются механики */
import type { ElementKind, Point } from '../types';

// Движок не знает о боссах, забеге и вопросах, он только зовёт эти точки в нужный момент.
// Что в каждой происходит и в каком порядке, написано в одном месте: mechanics/match/hooks.
export interface EngineHooks {
  rollElement(): ElementKind | null; // из чего новая фигура
  beforeSpawn(): void; // прошлая фигура закончена, следующей ещё нет
  pieceSpawned(): void; // фигура на поле, проверки места ещё не было
  pieceSlammed(): void; // упала с большой высоты, но ещё не закреплена
  tntLanded(): void; // динамит лёг: вместо фиксации взрыв
  beforeLock(): void; // клетки фигуры ещё не на поле
  pieceLocked(placed: Point[]): void; // уже на поле, ряды ещё не собраны
  rowsCleared(rows: number, bombs: number, heavy: number): void; // heavy: множитель за несколько рядов
  rainbowBurned(cells: number): void;
  clusterBurned(cells: number, chain: number, paint: number): void; // chain: какой по счёту взрыв подряд
  moveFinished(spin: boolean): void; // ряды и взрывы посчитаны
  beforeHold(): void; // обмен через Hold разрешён и сейчас случится
  pieceHeld(): void; // обмен через Hold уже сделан
  toppedOut(): void; // фигуре нет места
}

export let hooks: EngineHooks;
export const setHooks = (next: EngineHooks) => {
  hooks = next;
};
