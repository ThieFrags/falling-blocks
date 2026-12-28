/** чтение состояния игры из компонентов */
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

// Логика меняет поля объектов и никому об этом не говорит, поэтому цикл раз в кадр просит всех перечитать своё.
// flushSync: интерфейс обновляется в том же кадре, что и поле.
export const notifyUi = () => flushSync(() => listeners.forEach(listener => listener()));

// Компонент обновится, только когда изменится выбранное. select возвращает число, строку, флаг или объект,
// который заменяют целиком: новый объект на каждый вызов зациклит отрисовку.
export const useGameState = <T>(select: () => T) => useSyncExternalStore(subscribe, select);
