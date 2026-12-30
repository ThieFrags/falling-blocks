/** порядок сторон входа: по кругу с разворотами или случайно без долгих повторов */
import { randomInt } from '../../common/random';
import { DIRECTIONS, type Direction, turnDirection } from '../direction';

export interface Course {
  step: 1 | -1; // по часовой или против
  last: Direction;
  repeats: number; // сколько раз подряд уже выпала последняя сторона
  made: number; // сторон роздано с начала счёта
}

// reverseEvery: через сколько фигур обход меняет направление, 0 никогда
export function circleEntry(course: Course, reverseEvery = 0) {
  const isReversed = reverseEvery > 0 && course.made > 0 && course.made % reverseEvery === 0;
  if (isReversed) course.step = course.step === 1 ? -1 : 1;
  remember(course, turnDirection(course.last, course.step));
  return { dir: course.last, isReversed };
}

export function randomEntry(course: Course, maxRepeats: number) {
  const open = DIRECTIONS.filter(dir => dir !== course.last || course.repeats < maxRepeats);
  remember(course, open[randomInt(0, open.length - 1)]);
  return course.last;
}

function remember(course: Course, dir: Direction) {
  course.repeats = dir === course.last ? course.repeats + 1 : 1;
  course.last = dir;
  course.made++;
}
