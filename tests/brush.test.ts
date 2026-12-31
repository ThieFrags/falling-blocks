// Геометрия кисти: то, что холст делает сам, а для видеокарты считаем мы.
import { describe, expect, it } from 'vitest';
import {
  arcAngles,
  clipFigure,
  dashLine,
  isConvex,
  shapesOf,
  signedArea,
} from '../src/app/canvas/pixi/geometry';

const square = (x: number, y: number, size: number) => [x, y, x + size, y, x + size, y + size, x, y + size];
const reversed = (points: number[]) => {
  const back: number[] = [];
  for (let i = points.length - 2; i >= 0; i -= 2) back.push(points[i], points[i + 1]);
  return back;
};

describe('дуга', () => {
  const sweep = (start: number, end: number, isBackward: boolean) => {
    const angles = arcAngles(start, end, isBackward, 50);
    return angles.at(-1)! - angles[0];
  };
  it('больше оборота это ровно оборот', () => expect(sweep(0, 7, false)).toBeCloseTo(Math.PI * 2));
  it('назад от нуля до оборота тоже полный круг', () =>
    expect(sweep(0, Math.PI * 2, true)).toBeCloseTo(-Math.PI * 2));
  it('без длины остаётся точкой', () => expect(sweep(1, 1, false)).toBe(0));
  it('назад идёт длинной дорогой, если конец впереди', () =>
    expect(sweep(0, Math.PI / 2, true)).toBeCloseTo(-Math.PI * 1.5));
});

describe('контуры', () => {
  it('внутренний контур в обратную сторону вырезает дырку', () => {
    const shapes = shapesOf([square(0, 0, 10), reversed(square(3, 3, 4))]);
    expect(shapes).toHaveLength(1);
    expect(shapes[0].holes).toHaveLength(1);
  });
  it('в ту же сторону остаётся отдельной фигурой', () =>
    expect(shapesOf([square(0, 0, 10), square(3, 3, 4)])).toHaveLength(2));
  it('вогнутую фигуру отличает от выпуклой', () => {
    expect(isConvex(square(0, 0, 5))).toBe(true);
    expect(isConvex([0, 0, 10, 0, 5, 3, 5, 10])).toBe(false);
  });
});

describe('обрезка', () => {
  const figure = (points: number[]) => {
    const [x0, y0] = points,
      size = points[2] - x0;
    return points.flatMap((x, i) =>
      i % 2 ? [] : [x, points[i + 1], (x - x0) / size, (points[i + 1] - y0) / size],
    );
  };
  it('режет картинку вместе с фигурой', () => {
    const kept = clipFigure(figure(square(0, 0, 10)), square(5, 0, 20));
    const xs = kept.filter((_, i) => i % 4 === 0),
      us = kept.filter((_, i) => i % 4 === 2);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([5, 10]);
    expect([Math.min(...us), Math.max(...us)]).toEqual([0.5, 1]);
  });
  it('направление окна не важно', () => {
    const flat = (points: number[]) => points.filter((_, i) => i % 4 < 2);
    const one = clipFigure(figure(square(0, 0, 10)), square(5, 5, 20)),
      other = clipFigure(figure(square(0, 0, 10)), reversed(square(5, 5, 20)));
    expect(Math.abs(signedArea(flat(one)))).toBe(25);
    expect(Math.abs(signedArea(flat(other)))).toBe(25);
  });
  it('мимо окна не остаётся ничего', () =>
    expect(clipFigure(figure(square(0, 0, 4)), square(5, 5, 4))).toEqual([]));
});

describe('пунктир', () => {
  it('штрихи идут через пробелы и переживают угол', () => {
    const dashes = dashLine([0, 0, 10, 0, 10, 10], [6, 4], 0);
    expect(dashes).toEqual([
      [0, 0, 6, 0],
      [10, 0, 10, 6],
    ]);
  });
  it('сдвиг начинает с середины штриха', () =>
    expect(dashLine([0, 0, 10, 0], [6, 4], 3)[0]).toEqual([0, 0, 3, 0]));
});
