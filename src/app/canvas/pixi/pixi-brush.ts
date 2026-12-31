/** кисть на PixiJS: те же команды, что у холста, а рисует видеокарта */
import { type BLEND_MODES, type Texture, Texture as Textures2d, buildLine, earcut } from 'pixi.js';
import { el } from '../../common/dom';
import type { PageBrush } from './brush';
import {
  type Points,
  type Shape,
  arcAngles,
  bezierPoints,
  clipFigure,
  dashLine,
  isConvex,
  shapesOf,
} from './geometry';
import type { BrushMesh } from './mesh';
import type { Stops, Textures } from './textures';

const WHITE = 0xffffff;
const NEAREST_PIXEL = 4; // надпись сдвигаем с точностью до четверти точки экрана
const COLORS_KEPT = 4000;
const NOT_COLOR = -1;

type Paint = string | CanvasGradient | CanvasPattern;

class Gradient implements CanvasGradient {
  stops: Stops = [];
  constructor(
    readonly isRadial: boolean,
    readonly from: Points, // x, y, а у круглого ещё и радиус
    readonly to: Points,
  ) {}
  addColorStop(at: number, color: string) {
    this.stops.push([at, color]);
  }
}

// как раскрасить фигуру: картинка и место каждой точки экрана на ней
interface Skin {
  texture: Texture;
  color: number;
  place: ((x: number, y: number) => [number, number]) | null;
}

interface Clip {
  windows: Points[]; // выпуклые окна: рисунок виден в любом из них
  box: [number, number, number, number] | null; // если окно одно и стоит ровно
}

const START = {
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  e: 0,
  f: 0,
  globalAlpha: 1,
  globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
  imageSmoothingEnabled: true,
  fillStyle: '#000000' as Paint,
  strokeStyle: '#000000' as Paint,
  lineWidth: 1,
  lineCap: 'butt' as CanvasLineCap,
  lineJoin: 'miter' as CanvasLineJoin,
  lineDashOffset: 0,
  dash: [] as number[],
  font: '10px sans-serif',
  textAlign: 'start' as CanvasTextAlign,
  textBaseline: 'alphabetic' as CanvasTextBaseline,
  clip: null as Clip | null,
};
type State = typeof START;

// остальные способы наложения игра на странице не использует
const BLENDS: Partial<Record<GlobalCompositeOperation, BLEND_MODES>> = {
  'source-over': 'normal',
  lighter: 'add',
  'destination-out': 'erase',
};

// настоящий холст: понимает любую запись цвета и меряет надписи
const probe = el('canvas').getContext('2d')!;
const colors = new Map<string, number>(); // непрозрачность в старшем байте, дальше синий, зелёный, красный

function readColor(color: string): number {
  let known = colors.get(color);
  if (known !== undefined) return known;
  probe.fillStyle = '#000';
  probe.fillStyle = color;
  const text = probe.fillStyle;
  if (text === '#000000') {
    // чёрный это или непонятная запись, которую холст пропустил
    probe.fillStyle = '#fff';
    probe.fillStyle = color;
    if (probe.fillStyle !== text) return NOT_COLOR;
  }
  let [r, g, b, a] = [0, 0, 0, 1];
  if (text[0] === '#') {
    const rgb = parseInt(text.slice(1), 16);
    [r, g, b] = [rgb >> 16, (rgb >> 8) & 255, rgb & 255];
  } else [r, g, b, a = 1] = text.match(/[\d.]+/g)!.map(Number);
  known = ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;
  if (colors.size > COLORS_KEPT) colors.clear();
  colors.set(color, known);
  return known;
}

const fade = (color: number, alpha: number) =>
  ((Math.round((color >>> 24) * alpha) << 24) | (color & WHITE)) >>> 0;

interface Contour {
  points: Points;
  isClosed: boolean;
}

export class PixiBrush implements PageBrush {
  private now: State = { ...START };
  private saved: State[] = [];
  private contours: Contour[] = [];
  private pen: Points | null = null; // точка, с которой продолжится линия

  constructor(
    private mesh: BrushMesh,
    private textures: Textures,
    // то, что уже нарисовано, обычным холстом
    private snapshot: () => HTMLCanvasElement,
  ) {}

  // чистый холст и настройки по умолчанию
  reset() {
    this.now = { ...START };
    this.saved.length = 0;
    this.contours = [];
    this.pen = null;
    this.mesh.clear();
  }

  bend(shift: (x: number, y: number) => [number, number]) {
    this.mesh.bend(shift);
  }

  // ---------- настройки ----------
  save() {
    this.saved.push({ ...this.now });
  }
  restore() {
    const before = this.saved.pop();
    if (before) this.now = before;
  }

  get globalAlpha() {
    return this.now.globalAlpha;
  }
  set globalAlpha(alpha) {
    if (alpha >= 0 && alpha <= 1) this.now.globalAlpha = alpha; // неверное значение холст пропускает, и мы тоже
  }
  get globalCompositeOperation() {
    return this.now.globalCompositeOperation;
  }
  set globalCompositeOperation(operation) {
    this.now.globalCompositeOperation = operation;
  }
  get imageSmoothingEnabled() {
    return this.now.imageSmoothingEnabled;
  }
  set imageSmoothingEnabled(isOn) {
    this.now.imageSmoothingEnabled = isOn;
  }
  get fillStyle() {
    return this.now.fillStyle;
  }
  // непонятный цвет холст пропускает: остаётся прежний
  set fillStyle(paint) {
    if (typeof paint !== 'string' || readColor(paint) !== NOT_COLOR) this.now.fillStyle = paint;
  }
  get strokeStyle() {
    return this.now.strokeStyle;
  }
  set strokeStyle(paint) {
    if (typeof paint !== 'string' || readColor(paint) !== NOT_COLOR) this.now.strokeStyle = paint;
  }
  get lineWidth() {
    return this.now.lineWidth;
  }
  set lineWidth(width) {
    if (width > 0 && width < Infinity) this.now.lineWidth = width;
  }
  get lineCap() {
    return this.now.lineCap;
  }
  set lineCap(cap) {
    this.now.lineCap = cap;
  }
  get lineJoin() {
    return this.now.lineJoin;
  }
  set lineJoin(join) {
    this.now.lineJoin = join;
  }
  get lineDashOffset() {
    return this.now.lineDashOffset;
  }
  set lineDashOffset(offset) {
    this.now.lineDashOffset = offset;
  }
  setLineDash(dash: Iterable<number>) {
    this.now.dash = [...dash];
  }
  get font() {
    return this.now.font;
  }
  set font(font) {
    this.now.font = font;
  }
  get textAlign() {
    return this.now.textAlign;
  }
  set textAlign(align) {
    this.now.textAlign = align;
  }
  get textBaseline() {
    return this.now.textBaseline;
  }
  set textBaseline(baseline) {
    this.now.textBaseline = baseline;
  }

  // ---------- сдвиг, поворот, масштаб ----------
  transform(a: number, b: number, c: number, d: number, e: number, f: number) {
    const now = this.now,
      { a: a0, b: b0, c: c0, d: d0 } = now;
    now.a = a0 * a + c0 * b;
    now.b = b0 * a + d0 * b;
    now.c = a0 * c + c0 * d;
    now.d = b0 * c + d0 * d;
    now.e += a0 * e + c0 * f;
    now.f += b0 * e + d0 * f;
  }
  translate(x: number, y: number) {
    const now = this.now;
    now.e += now.a * x + now.c * y;
    now.f += now.b * x + now.d * y;
  }
  scale(x: number, y: number) {
    const now = this.now;
    now.a *= x;
    now.b *= x;
    now.c *= y;
    now.d *= y;
  }
  rotate(angle: number) {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    this.transform(cos, sin, -sin, cos, 0, 0);
  }
  setTransform(a?: number | DOMMatrix2DInit, b = 0, c = 0, d = 1, e = 0, f = 0) {
    if (typeof a === 'object') Object.assign(this.now, { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, a);
    else Object.assign(this.now, { a: a ?? 1, b, c, d, e, f });
  }
  getTransform() {
    const { a, b, c, d, e, f } = this.now;
    return new DOMMatrix([a, b, c, d, e, f]);
  }

  private toScreen(x: number, y: number): Points {
    const { a, b, c, d, e, f } = this.now;
    return [a * x + c * y + e, b * x + d * y + f];
  }
  private toLocal(x: number, y: number): Points {
    const { a, b, c, d, e, f } = this.now,
      det = a * d - b * c || 1e-9;
    return [(d * (x - e) - c * (y - f)) / det, (a * (y - f) - b * (x - e)) / det];
  }
  private get zoom() {
    const { a, b, c, d } = this.now;
    return Math.sqrt(Math.abs(a * d - b * c));
  }

  // ---------- прямоугольники и картинки ----------
  // холст всегда рисуют заново, поэтому стереть его целиком значит забыть нарисованное
  clearRect(x: number, y: number, width: number, height: number) {
    if (!this.mesh.runs.length) return;
    this.save();
    this.now.globalAlpha = 1;
    this.now.globalCompositeOperation = 'destination-out';
    this.now.fillStyle = '#000';
    this.fillRect(x, y, width, height);
    this.restore();
  }

  fillRect(x: number, y: number, width: number, height: number) {
    const skin = this.skinOf(this.now.fillStyle);
    if (skin) this.putQuad(skin, x, y, width, height);
  }

  strokeRect(x: number, y: number, width: number, height: number) {
    const { dash, lineWidth } = this.now;
    if (dash.length) {
      const [contours, pen] = [this.contours, this.pen];
      this.beginPath();
      this.rect(x, y, width, height);
      this.stroke();
      [this.contours, this.pen] = [contours, pen];
      return;
    }
    const skin = this.skinOf(this.now.strokeStyle),
      half = lineWidth / 2;
    if (!skin) return;
    if (width <= lineWidth || height <= lineWidth) {
      this.putQuad(skin, x - half, y - half, width + lineWidth, height + lineWidth);
      return;
    }
    this.putQuad(skin, x - half, y - half, width + lineWidth, lineWidth);
    this.putQuad(skin, x - half, y + height - half, width + lineWidth, lineWidth);
    this.putQuad(skin, x - half, y + half, lineWidth, height - lineWidth);
    this.putQuad(skin, x + width - half, y + half, lineWidth, height - lineWidth);
  }

  drawImage(image: CanvasImageSource, ...at: number[]) {
    const canvas = image as HTMLCanvasElement; // других картинок в игре нет
    if (!canvas.width || !canvas.height) return;
    const { width, height } = canvas,
      [sx, sy, sw, sh, x, y, w, h] =
        at.length > 4 ? at : [0, 0, width, height, at[0], at[1], at[2] ?? width, at[3] ?? height],
      texture = this.textures.ofCanvas(canvas, this.now.imageSmoothingEnabled),
      color = fade(0xffffffff, this.now.globalAlpha);
    if (!(color >>> 24)) return;
    this.putQuad({ texture, color, place: null }, x, y, w, h, [
      sx / width,
      sy / height,
      (sx + sw) / width,
      (sy + sh) / height,
    ]);
  }

  private putQuad(
    skin: Skin,
    x: number,
    y: number,
    width: number,
    height: number,
    [u0, v0, u1, v1] = [0, 0, 1, 1],
  ) {
    const { a, b, c, d, e, f, clip } = this.now,
      [right, bottom] = [x + width, y + height],
      x0 = a * x + c * y + e,
      y0 = b * x + d * y + f,
      x1 = a * right + c * y + e,
      y1 = b * right + d * y + f,
      x2 = a * right + c * bottom + e,
      y2 = b * right + d * bottom + f,
      x3 = a * x + c * bottom + e,
      y3 = b * x + d * bottom + f;
    if (clip || skin.place) {
      this.putFigure(skin, [x0, y0, u0, v0, x1, y1, u1, v0, x2, y2, u1, v1, x3, y3, u0, v1]);
      return;
    }
    const { mesh } = this,
      run = mesh.open(skin.texture, this.blend, 4, 6),
      first = mesh.vertexCount;
    mesh.addVertex(run, x0, y0, u0, v0, skin.color);
    mesh.addVertex(run, x1, y1, u1, v0, skin.color);
    mesh.addVertex(run, x2, y2, u1, v1, skin.color);
    mesh.addVertex(run, x3, y3, u0, v1, skin.color);
    mesh.addFan(run, first, 4);
  }

  private get blend(): BLEND_MODES {
    return BLENDS[this.now.globalCompositeOperation] ?? 'normal';
  }

  // Выпуклая фигура: x, y, u, v каждой точки. Здесь же обрезка
  private putFigure(skin: Skin, figure: number[]) {
    const { clip } = this.now;
    if (skin.place)
      for (let i = 0; i < figure.length; i += 4)
        [figure[i + 2], figure[i + 3]] = skin.place(figure[i], figure[i + 1]);
    if (!clip) {
      this.putFan(skin, figure);
      return;
    }
    const { box } = clip;
    if (box) {
      let [isIn, left, top, right, bottom] = [true, Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < figure.length; i += 4) {
        const [x, y] = [figure[i], figure[i + 1]];
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      if (right <= box[0] || left >= box[2] || bottom <= box[1] || top >= box[3]) return;
      isIn = left >= box[0] && right <= box[2] && top >= box[1] && bottom <= box[3];
      if (isIn) {
        this.putFan(skin, figure);
        return;
      }
    }
    for (const window of clip.windows) {
      const kept = clipFigure(figure, window);
      if (kept.length >= 12) this.putFan(skin, kept);
    }
  }

  private putFan({ texture, color }: Skin, figure: number[]) {
    const { mesh } = this,
      count = figure.length / 4,
      run = mesh.open(texture, this.blend, count, (count - 2) * 3),
      first = mesh.vertexCount;
    for (let i = 0; i < figure.length; i += 4)
      mesh.addVertex(run, figure[i], figure[i + 1], figure[i + 2], figure[i + 3], color);
    mesh.addFan(run, first, count);
  }

  // ---------- цвета и градиенты ----------
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient {
    return new Gradient(false, [x0, y0], [x1, y1]);
  }
  createRadialGradient(
    x0: number,
    y0: number,
    r0: number,
    x1: number,
    y1: number,
    r1: number,
  ): CanvasGradient {
    return new Gradient(true, [x0, y0, r0], [x1, y1, r1]); // центры в игре всегда совпадают
  }

  private skinOf(paint: Paint): Skin | null {
    const { globalAlpha } = this.now;
    if (paint instanceof Gradient) {
      const color = fade(0xffffffff, globalAlpha);
      return color >>> 24 ? { ...this.gradientSkin(paint), color } : null;
    }
    const color = fade(readColor(paint as string), globalAlpha);
    return color >>> 24 ? { texture: Textures2d.WHITE, color, place: null } : null;
  }

  private gradientSkin({ isRadial, from, to, stops }: Gradient): Omit<Skin, 'color'> {
    const [x0, y0, r0 = 0] = from,
      [x1, y1, r1 = 1] = to,
      inner = r0 / r1,
      key = `${isRadial}|${inner.toFixed(3)}|${stops.map(([at, color]) => at.toFixed(3) + color).join()}`,
      texture = this.textures.gradient(key, isRadial, inner, stops);
    if (isRadial)
      return {
        texture,
        place: (x, y) => {
          const [u, v] = this.toLocal(x, y);
          return [0.5 + (u - x1) / (2 * r1), 0.5 + (v - y1) / (2 * r1)];
        },
      };
    const [dx, dy] = [x1 - x0, y1 - y0],
      long = dx * dx + dy * dy || 1e-9;
    return {
      texture,
      place: (x, y) => {
        const [u, v] = this.toLocal(x, y);
        return [((u - x0) * dx + (v - y0) * dy) / long, 0.5];
      },
    };
  }

  // ---------- контуры ----------
  beginPath() {
    this.contours = [];
    this.pen = null;
  }
  moveTo(x: number, y: number) {
    this.start(this.toScreen(x, y));
  }
  lineTo(x: number, y: number) {
    this.extend(this.toScreen(x, y));
  }
  closePath() {
    const last = this.contours.at(-1);
    if (!last || last.isClosed || !this.pen) return;
    last.isClosed = true;
    this.pen = last.points.slice(0, 2);
  }

  private start(points: Points) {
    this.contours.push({ points, isClosed: false });
    this.pen = points.slice(-2);
  }
  private extend(points: Points) {
    const last = this.contours.at(-1);
    if (!this.pen) this.start(points);
    else {
      // после closePath линия идёт дальше от начала контура
      if (last!.isClosed) this.contours.push({ points: [...this.pen, ...points], isClosed: false });
      else last!.points.push(...points);
      this.pen = points.slice(-2);
    }
  }

  rect(x: number, y: number, width: number, height: number) {
    const corners = [
      [x, y],
      [x + width, y],
      [x + width, y + height],
      [x, y + height],
    ];
    this.start(corners.flatMap(([px, py]) => this.toScreen(px, py)));
    this.closePath();
  }
  roundRect(
    x: number,
    y: number,
    width: number,
    height: number,
    radii: number | DOMPointInit | Iterable<number | DOMPointInit> = 0,
  ) {
    const r = Math.min(radii as number, width / 2, height / 2), // в игре у всех углов один радиус
      points: Points = [];
    for (const [cx, cy, quarter] of [
      [x + width - r, y + r, -1],
      [x + width - r, y + height - r, 0],
      [x + r, y + height - r, 1],
      [x + r, y + r, 2],
    ])
      for (const angle of arcAngles(
        (quarter * Math.PI) / 2,
        ((quarter + 1) * Math.PI) / 2,
        false,
        r * this.zoom,
      ))
        points.push(...this.toScreen(cx + r * Math.cos(angle), cy + r * Math.sin(angle)));
    this.start(points);
    this.closePath();
  }
  arc(x: number, y: number, radius: number, start: number, end: number, isBackward = false) {
    this.ellipse(x, y, radius, radius, 0, start, end, isBackward);
  }
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    turn: number,
    start: number,
    end: number,
    isBackward = false,
  ) {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      points: Points = [],
      { a, b, c, d } = this.now,
      // растянутому кругу хватает точности по длинной стороне
      stretch = Math.max(Math.hypot(a, b), Math.hypot(c, d));
    for (const angle of arcAngles(start, end, isBackward, Math.max(radiusX, radiusY) * stretch)) {
      const [px, py] = [radiusX * Math.cos(angle), radiusY * Math.sin(angle)];
      points.push(...this.toScreen(x + px * cos - py * sin, y + px * sin + py * cos));
    }
    this.extend(points);
  }
  quadraticCurveTo(x1: number, y1: number, x: number, y: number) {
    const mid = this.toScreen(x1, y1),
      end = this.toScreen(x, y),
      from = this.pen ?? mid,
      near = (point: Points): Points => [
        point[0] + ((mid[0] - point[0]) * 2) / 3,
        point[1] + ((mid[1] - point[1]) * 2) / 3,
      ];
    this.extend(bezierPoints(from, near(from), near(end), end));
  }
  bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number) {
    const first = this.toScreen(x1, y1);
    this.extend(bezierPoints(this.pen ?? first, first, this.toScreen(x2, y2), this.toScreen(x, y)));
  }

  fill() {
    if (this.now.globalCompositeOperation === 'saturation') {
      this.fadeColors();
      return;
    }
    const skin = this.skinOf(this.now.fillStyle);
    if (skin) this.fillShapes(skin, this.shapes());
  }

  private shapes = () => shapesOf(this.contours.map(({ points }) => points));

  private fillShapes(skin: Skin, shapes: Shape[]) {
    for (const { outline, holes } of shapes) {
      if (!holes.length && isConvex(outline)) {
        const figure: number[] = [];
        for (let i = 0; i < outline.length; i += 2) figure.push(outline[i], outline[i + 1], 0, 0);
        this.putFigure(skin, figure);
        continue;
      }
      const points = [...outline],
        starts = holes.map(hole => {
          const start = points.length / 2;
          points.push(...hole);
          return start;
        });
      this.putTriangles(skin, points, earcut(points, starts));
    }
  }

  private putTriangles(skin: Skin, points: Points, indices: number[]) {
    if (this.now.clip || skin.place) {
      for (let i = 0; i < indices.length; i += 3) {
        const figure: number[] = [];
        for (let n = 0; n < 3; n++)
          figure.push(points[indices[i + n] * 2], points[indices[i + n] * 2 + 1], 0, 0);
        this.putFigure(skin, figure);
      }
      return;
    }
    const { mesh } = this,
      run = mesh.open(skin.texture, this.blend, points.length / 2, indices.length),
      first = mesh.vertexCount;
    for (let i = 0; i < points.length; i += 2)
      mesh.addVertex(run, points[i], points[i + 1], 0, 0, skin.color);
    for (let i = 0; i < indices.length; i += 3)
      mesh.addTriangle(run, first + indices[i], first + indices[i + 1], first + indices[i + 2]);
  }

  stroke() {
    const { lineWidth, lineCap, lineJoin, lineDashOffset, dash, a, b, c, d } = this.now,
      skin = this.skinOf(this.now.strokeStyle);
    if (!skin) return;
    const { zoom } = this,
      // под сплющенным масштабом линия толще в одну сторону: обводим до масштаба, а потом сплющиваем
      isEven =
        Math.abs(a * c + b * d) < 1e-6 * zoom && Math.abs(Math.hypot(a, b) - Math.hypot(c, d)) < 1e-4 * zoom,
      style = {
        width: lineWidth * (isEven ? zoom : 1),
        alignment: 0.5,
        cap: lineCap,
        join: lineJoin,
        miterLimit: 10,
      };
    for (const { points, isClosed } of this.contours) {
      let line = isEven ? points : this.mapPoints(points, (x, y) => this.toLocal(x, y)),
        isLoop = isClosed;
      if (line.length < 4) continue;
      let lines = [line];
      if (dash.length) {
        const unit = isEven ? zoom : 1;
        if (isClosed) line = [...line, line[0], line[1]];
        isLoop = false;
        lines = dashLine(
          line,
          dash.map(long => long * unit),
          lineDashOffset * unit,
        );
      }
      for (const part of lines) {
        const vertices: Points = [],
          indices: number[] = [];
        buildLine(part, style, false, isLoop, vertices, indices);
        this.putTriangles(
          skin,
          isEven ? vertices : this.mapPoints(vertices, (x, y) => this.toScreen(x, y)),
          indices,
        );
      }
    }
  }

  private mapPoints(points: Points, to: (x: number, y: number) => Points): Points {
    const mapped: Points = [];
    for (let i = 0; i < points.length; i += 2) mapped.push(...to(points[i], points[i + 1]));
    return mapped;
  }

  clip() {
    const { now } = this,
      before = now.clip,
      windows: Points[] = [];
    for (const { points } of this.contours) {
      if (points.length < 6) continue;
      if (!before) windows.push(points);
      else
        for (const window of before.windows) {
          const figure: number[] = [];
          for (let i = 0; i < points.length; i += 2) figure.push(points[i], points[i + 1], 0, 0);
          const kept = clipFigure(figure, window);
          if (kept.length >= 12) windows.push(kept.filter((_, i) => i % 4 < 2));
        }
    }
    now.clip = { windows, box: boxOf(windows) };
    // ничего не видно: рисовать дальше некуда, но настройки пусть меняются как обычно
    if (!windows.length) now.clip.box = [0, 0, 0, 0];
  }

  // Обесцветить уже нарисованное внутри контура. Видеокарта так накладывать не умеет, зато умеет холст
  private fadeColors() {
    const gray = this.snapshot(),
      c = gray.getContext('2d')!;
    c.globalCompositeOperation = 'saturation';
    c.fillStyle = '#808080';
    c.fillRect(0, 0, gray.width, gray.height);
    // непрозрачность оставляем прежней: серым становится только нарисованное
    const { width, height } = gray,
      texture = this.textures.ofCanvas(gray, false);
    this.save();
    this.now.globalCompositeOperation = 'source-over';
    this.fillShapes(
      { texture, color: fade(0xffffffff, this.now.globalAlpha), place: (x, y) => [x / width, y / height] },
      this.shapes(),
    );
    this.restore();
  }

  // ---------- надписи ----------
  measureText(text: string) {
    const { font, textAlign, textBaseline } = this.now;
    Object.assign(probe, { font, textAlign, textBaseline });
    return probe.measureText(text);
  }
  fillText(text: string, x: number, y: number) {
    this.putText(text, x, y, this.now.fillStyle, false);
  }
  strokeText(text: string, x: number, y: number) {
    this.putText(text, x, y, this.now.strokeStyle, true);
  }

  private putText(text: string, x: number, y: number, paint: Paint, isStroke: boolean) {
    const { now, zoom } = this,
      { a, b, c, d, font, textAlign: align, textBaseline: baseline, globalAlpha } = now,
      skin = this.skinOf(paint);
    if (!skin || !text.trim() || zoom < 0.01) return;
    const [px, py] = this.toScreen(x, y),
      isStraight = Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6 && Math.abs(a - d) < 1e-6 && a > 0,
      snap = (at: number) => Math.round((at - Math.floor(at)) * NEAREST_PIXEL) / NEAREST_PIXEL,
      [shiftX, shiftY] = isStraight ? [snap(px), snap(py)] : [0, 0],
      picture = this.textures.text({
        text,
        font,
        align,
        baseline,
        color: typeof paint === 'string' ? paint : '#fff',
        stroke: isStroke ? { width: now.lineWidth, join: now.lineJoin, cap: now.lineCap } : null,
        scale: zoom,
        shiftX,
        shiftY,
      });
    if (!picture) return;
    const { texture, left, top, width, height, isTinted } = picture,
      look = { texture, color: isTinted ? skin.color : fade(0xffffffff, globalAlpha), place: null };
    this.save();
    if (isStraight) this.setTransform(1, 0, 0, 1, Math.floor(px), Math.floor(py));
    else this.setTransform(a / zoom, b / zoom, c / zoom, d / zoom, px, py);
    this.putQuad(look, left, top, width, height);
    this.restore();
  }
}

function boxOf(windows: Points[]): Clip['box'] {
  if (windows.length !== 1 || windows[0].length !== 8) return null;
  const [x0, y0, x1, y1, x2, y2, x3, y3] = windows[0],
    isStraight =
      (y0 === y1 && x1 === x2 && y2 === y3 && x3 === x0) ||
      (x0 === x1 && y1 === y2 && x2 === x3 && y3 === y0);
  if (!isStraight) return null;
  return [Math.min(x0, x2), Math.min(y0, y2), Math.max(x0, x2), Math.max(y0, y2)];
}
