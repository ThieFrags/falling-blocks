/** холст поля: размер клетки и место на экране */
import { $ } from '../../common/dom';

export const CELL = 30; // логический размер клетки поля, сам холст вдвое плотнее

export const boardRect = () => $('board').getBoundingClientRect();

// Правый край поля без тряски экрана. По нему считают моменты, от которых зависит ход партии:
// от тряски они сдвигались бы на случайный кадр.
export function boardRightAtRest() {
  const board = $('board');
  let x = board.offsetWidth;
  for (let e: Element | null = board; e instanceof HTMLElement; e = e.offsetParent) x += e.offsetLeft;
  return x;
}
