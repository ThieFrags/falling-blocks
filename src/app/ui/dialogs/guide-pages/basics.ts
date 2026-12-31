/** «Основы»: только правила тетриса. Всё, что есть не во всех режимах, пишем на страницах режимов */
import { COLORS } from '../../../../domain/config/shared/piece-shapes';
import { keysOf } from '../../key-names';
import { art } from './page';
import type { GuidePage } from './page';

export const BASICS: GuidePage = {
  title: 'Как играть',
  draw(c) {
    const { many, say } = art(c);
    many(
      [
        [1, 1],
        [2, 1],
        [3, 1],
        [2, 0],
      ],
      COLORS[2],
    );
    many(
      [
        [9, 0],
        [9, 1],
        [9, 2],
        [8, 2],
      ],
      COLORS[6],
    );
    for (let x = 0; x < 14; x++) if (x !== 6) many([[x, 4]], COLORS[x % 7]);
    many(
      [
        [6, 2],
        [6, 3],
      ],
      '#ffffff30',
    );
    say('↓', 130, 28, 22);
  },
  text: () => [
    'Собирай ряды без пустых мест: полный ряд исчезает и приносит очки.',
    `Двигай фигуру: ${keysOf('left')} и ${keysOf('right')}. Поворачивай: ${keysOf('rot')}.`,
    `Сбрось вниз: ${keysOf('drop')}. Просто ускорить: ${keysOf('down')}.`,
    `Отложи фигуру на потом (Hold): ${keysOf('hold')}. Пауза: ${keysOf('pause')}.`,
    'Башня доросла до верха поля, и игра окончена.',
  ],
};
