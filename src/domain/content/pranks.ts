/** пакости с фигурами */
import type { Prank } from '../types';
import { resources } from '../common/utils';
import { PRANKS_POWER } from '../config/modes/rogue-pranks';

// Пакости с фигурами: рогалик и подарок Гада. pieces: на сколько фигур действует
const pranks = {
  drunk: {
    name: 'Пьяная фигура',
    text: 'Две фигуры шатаются и сами доворачиваются',
    icon: 'dizzy',
    pieces: PRANKS_POWER.drunk.pieces,
  },
  giant: {
    name: 'Гигантская фигура',
    text: `Вдвое больше обычной и каменная. Уложишь: получишь ${resources(PRANKS_POWER.giant.resources)}`,
    icon: 'giant',
    pieces: PRANKS_POWER.giant.pieces,
    reward: PRANKS_POWER.giant.resources,
  },
  jelly: {
    name: 'Желе',
    text: 'Три фигуры растекаются: клетки проваливаются в дырки под ними',
    icon: 'jelly',
    pieces: PRANKS_POWER.jelly.pieces,
  },
} satisfies Record<string, Prank>;
export const PRANKS: Record<keyof typeof pranks, Prank> = pranks;
