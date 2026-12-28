/** пакости с фигурами */
import type { Prank } from '../types';

// Пакости с фигурами: рогалик и подарок Гада. pieces: на сколько фигур действует
const pranks = {
  drunk: {
    name: 'Пьяная фигура',
    text: 'Две фигуры шатаются и сами доворачиваются',
    icon: 'dizzy',
    pieces: 2,
  },
  giant: {
    name: 'Гигантская фигура',
    text: 'Вдвое больше обычной и каменная. Уложишь: получишь 6 ресурсов',
    icon: 'giant',
    pieces: 1,
    reward: 6,
  },
  jelly: {
    name: 'Желе',
    text: 'Три фигуры растекаются: клетки проваливаются в дырки под ними',
    icon: 'jelly',
    pieces: 3,
  },
} satisfies Record<string, Prank>;
export const PRANKS: Record<keyof typeof pranks, Prank> = pranks;
export const PRANK_WARNING = 2000; // предупреждение, мс
export const PRANK_EVERY = [30000, 50000] as const; // в комнатах рогалика со второго этажа
