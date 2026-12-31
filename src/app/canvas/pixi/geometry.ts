/** геометрия кисти: кривые в ломаные, пунктир и обрезка. Без PixiJS и холста */

// точки подряд: x, y, x, y…
export type Points = number[];

const CURVE_ERROR_PX = 0.15; // на столько ломаная отходит от настоящей кривой
const MAX_CURVE_STEPS = 128;
const FULL_TURN = Math.PI * 2;

// Углы дуги: от начала до конца с одинаковым шагом. radiusPx в точках экрана: большому кругу шагов нужно больше
export function arcAngles(start: number, end: number, isBackward: boolean, radiusPx: number): number[] {
  let sweep = isBackward ? start - end : end - start;
  if (sweep >= FULL_TURN) sweep = FULL_TURN;
  // «не в ту сторону»: идём вокруг. Ровно оборот остаётся оборотом, как у холста
  else if (sweep < 0) sweep = FULL_TURN - (-sweep % FULL_TURN);
  const step = 2 * Math.acos(1 - Math.min(1, CURVE_ERROR_PX / Math.max(radiusPx, CURVE_ERROR_PX))),
    count = Math.min(MAX_CURVE_STEPS, Math.max(1, Math.ceil(sweep / step)));
  return Array.from({ length: count + 1 }, (_, i) => start + ((isBackward ? -sweep : sweep) * i) / count);
}

// Точки кривой Безье без первой; четыре опорные точки уже в координатах экрана
export function bezierPoints([x0, y0]: Points, [x1, y1]: Points, [x2, y2]: Points, [x3, y3]: Points): Points {
  const long = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2),
    count = Math.min(MAX_CURVE_STEPS, Math.max(2, Math.ceil(Math.sqrt(long) * 1.2))),
    points: Points = [];
  for (let i = 1; i <= count; i++) {
    const t = i / count,
      s = 1 - t,
      [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
    points.push(a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3);
  }
  return points;
}

// Разрезать ломаную на штрихи: длины по очереди штрих, пробел, штрих…
export function dashLine(points: Points, pattern: number[], offset: number): Points[] {
  const total = pattern.reduce((sum, long) => sum + long, 0);
  if (!(total > 0)) return [points];
  const lengths = pattern.length % 2 ? [...pattern, ...pattern] : pattern,
    cycle = pattern.length % 2 ? total * 2 : total;
  let left = ((offset % cycle) + cycle) % cycle,
    at = 0;
  while (left >= lengths[at]) {
    left -= lengths[at];
    at = (at + 1) % lengths.length;
  }
  left = lengths[at] - left;
  const dashes: Points[] = [];
  let dash: Points | null = at % 2 ? null : [points[0], points[1]];
  for (let i = 2; i < points.length; i += 2) {
    let [x, y] = [points[i - 2], points[i - 1]];
    const [toX, toY] = [points[i], points[i + 1]];
    let far = Math.hypot(toX - x, toY - y);
    while (far > left) {
      x += ((toX - x) * left) / far;
      y += ((toY - y) * left) / far;
      far -= left;
      if (dash) {
        dash.push(x, y);
        dashes.push(dash);
        dash = null;
      } else dash = [x, y];
      at = (at + 1) % lengths.length;
      left = lengths[at];
    }
    left -= far;
    dash?.push(toX, toY);
  }
  if (dash && dash.length > 2) dashes.push(dash);
  return dashes;
}

export function signedArea(points: Points): number {
  let area = 0;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2)
    area += points[j] * points[i + 1] - points[i] * points[j + 1];
  return area / 2;
}

export function isInside(points: Points, x: number, y: number): boolean {
  let isIn = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const [x1, y1, x2, y2] = [points[i], points[i + 1], points[j], points[j + 1]];
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) isIn = !isIn;
  }
  return isIn;
}

export interface Shape {
  outline: Points;
  holes: Points[];
}

// Как правило ненулевой закрутки на холсте: контур внутри другого и обведённый в обратную сторону вырезает дырку
export function shapesOf(contours: Points[]): Shape[] {
  const known = contours
      .filter(points => points.length >= 6)
      .map(points => ({ points, area: signedArea(points) })),
    shapes = known.map(({ points }) => ({ outline: points, holes: [] as Points[] }));
  if (known.length < 2) return shapes;
  const isHole = known.map(({ points, area }, i) => {
    const owner = known.findIndex(
      (other, j) =>
        i !== j &&
        other.area * area < 0 &&
        Math.abs(other.area) > Math.abs(area) &&
        isInside(other.points, points[0], points[1]),
    );
    if (owner >= 0) shapes[owner].holes.push(points);
    return owner >= 0;
  });
  return shapes.filter((_, i) => !isHole[i]);
}

export function isConvex(points: Points): boolean {
  let side = 0;
  const { length } = points;
  for (let i = 0; i < length; i += 2) {
    const [ax, ay] = [points[i], points[i + 1]],
      [bx, by] = [points[(i + 2) % length], points[(i + 3) % length]],
      [cx, cy] = [points[(i + 4) % length], points[(i + 5) % length]],
      turn = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    if (Math.abs(turn) < 1e-6) continue;
    if (side && Math.sign(turn) !== side) return false;
    side = Math.sign(turn);
  }
  return true;
}

// Обрезать выпуклую фигуру выпуклым окном. Точка это x, y, u, v: картинка обрезается вместе с фигурой
export function clipFigure(figure: number[], window: Points): number[] {
  const side = signedArea(window) < 0 ? -1 : 1;
  let kept = figure;
  for (let i = 0; i < window.length && kept.length; i += 2) {
    const [ax, ay] = [window[i], window[i + 1]],
      [bx, by] = [window[(i + 2) % window.length], window[(i + 3) % window.length]],
      depth = (at: number) => side * ((bx - ax) * (kept[at + 1] - ay) - (by - ay) * (kept[at] - ax)),
      next: number[] = [];
    for (let at = 0; at < kept.length; at += 4) {
      const before = (at || kept.length) - 4,
        [now, was] = [depth(at), depth(before)];
      if (now >= 0 !== was >= 0) {
        const k = was / (was - now);
        for (let n = 0; n < 4; n++) next.push(kept[before + n] + (kept[at + n] - kept[before + n]) * k);
      }
      if (now >= 0) next.push(kept[at], kept[at + 1], kept[at + 2], kept[at + 3]);
    }
    kept = next;
  }
  return kept;
}
