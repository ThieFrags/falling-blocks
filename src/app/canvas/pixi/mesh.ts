/** треугольники одного холста: кисть их складывает, PixiJS отправляет на видеокарту */
import {
  type BLEND_MODES,
  type BatchableElement,
  type DefaultBatchElements,
  type InstructionSet,
  type Renderer,
  type Texture,
  DefaultBatcher,
  ExtensionType,
  Matrix,
  ViewContainer,
  extensions,
} from 'pixi.js';

const BATCHER = 'brush';
const PIPE = 'brush';
const VERTEX = 4; // x, y, u, v
const WORLD = new Matrix(); // точки кисть считает сама, сдвигать их не надо

// Подряд идущие треугольники с одной картинкой и одним способом наложения
interface Run {
  texture: Texture;
  blendMode: BLEND_MODES;
  attributeOffset: number;
  attributeSize: number;
  indexOffset: number;
  indexSize: number;
}

// Цвет у каждой точки свой, поэтому целый ряд прямоугольников уходит одним куском.
// У обычной пачки PixiJS цвет один на весь кусок, отсюда своя.
class BrushBatcher extends DefaultBatcher {
  name = BATCHER as unknown as DefaultBatcher['name'];

  packAttributes(
    element: DefaultBatchElements,
    floats: Float32Array,
    ints: Uint32Array,
    index: number,
    textureId: number,
  ) {
    const { points, colors, attributeOffset, attributeSize } = element as unknown as MeshPiece,
      texture = textureId << 16;
    let at = attributeOffset * VERTEX,
      to = index;
    for (let i = 0; i < attributeSize; i++) {
      floats[to] = points[at];
      floats[to + 1] = points[at + 1];
      floats[to + 2] = points[at + 2];
      floats[to + 3] = points[at + 3];
      ints[to + 4] = colors[attributeOffset + i];
      ints[to + 5] = texture;
      at += VERTEX;
      to += 6;
    }
  }
}

// То, что ждёт от куска сборщик пачек PixiJS
class MeshPiece {
  batcherName = BATCHER;
  topology = 'triangle-list' as const;
  packAsQuad = false;
  transform = WORLD;
  roundPixels = 0;
  color = 0;
  points!: Float32Array;
  colors!: Uint32Array;
  indices!: Uint32Array;
  texture!: Texture;
  blendMode!: BLEND_MODES;
  attributeOffset = 0;
  attributeSize = 0;
  indexOffset = 0;
  indexSize = 0;
}

export class BrushMesh extends ViewContainer {
  readonly renderPipeId = PIPE;
  batched = true;
  points = new Float32Array(4096 * VERTEX);
  colors = new Uint32Array(4096);
  indices = new Uint32Array(8192);
  vertexCount = 0;
  indexCount = 0;
  runs: Run[] = [];
  private pieces: MeshPiece[] = [];

  constructor() {
    super({ label: 'brush' });
  }

  // показать нарисованное: PixiJS соберёт пачки заново
  refresh() {
    this.onViewUpdate();
  }

  clear() {
    this.vertexCount = this.indexCount = 0;
    this.runs.length = 0;
  }

  // Начать фигуру: место под точки и продолжение прошлого куска, если картинка та же
  open(texture: Texture, blendMode: BLEND_MODES, vertices: number, indices: number): Run {
    if ((this.vertexCount + vertices) * VERTEX > this.points.length) {
      const [points, colors] = [this.points, this.colors],
        size = Math.max(colors.length * 2, this.vertexCount + vertices);
      this.points = new Float32Array(size * VERTEX);
      this.points.set(points);
      this.colors = new Uint32Array(size);
      this.colors.set(colors);
    }
    if (this.indexCount + indices > this.indices.length) {
      const old = this.indices;
      this.indices = new Uint32Array(Math.max(old.length * 2, this.indexCount + indices));
      this.indices.set(old);
    }
    const last = this.runs.at(-1);
    if (last && last.texture === texture && last.blendMode === blendMode) return last;
    const run = {
      texture,
      blendMode,
      attributeOffset: this.vertexCount,
      attributeSize: 0,
      indexOffset: this.indexCount,
      indexSize: 0,
    };
    this.runs.push(run);
    return run;
  }

  addVertex(run: Run, x: number, y: number, u: number, v: number, color: number) {
    const at = this.vertexCount * VERTEX;
    this.points[at] = x;
    this.points[at + 1] = y;
    this.points[at + 2] = u;
    this.points[at + 3] = v;
    this.colors[this.vertexCount++] = color;
    run.attributeSize++;
  }

  addTriangle(run: Run, a: number, b: number, c: number) {
    this.indices[this.indexCount++] = a;
    this.indices[this.indexCount++] = b;
    this.indices[this.indexCount++] = c;
    run.indexSize += 3;
  }

  // выпуклая фигура веером; точки уже добавлены, first номер первой
  addFan(run: Run, first: number, count: number) {
    for (let i = 2; i < count; i++) this.addTriangle(run, first, first + i - 1, first + i);
  }

  bend(shift: (x: number, y: number) => [number, number]) {
    for (let at = 0; at < this.vertexCount * VERTEX; at += VERTEX) {
      const [dx, dy] = shift(this.points[at], this.points[at + 1]);
      this.points[at] += dx;
      this.points[at + 1] += dy;
    }
  }

  // Отпечаток рисунка: совпал с прошлым, и рисовать заново незачем. versionOf: сколько раз обновляли картинку
  fingerprint(versionOf: (texture: Texture) => number): number {
    let hash = 0x811c9dc5;
    const add = (value: number) => {
      hash = Math.imul(hash ^ value, 0x01000193);
      hash ^= hash >>> 15;
    };
    const points = new Uint32Array(this.points.buffer, 0, this.vertexCount * VERTEX);
    for (let i = 0; i < points.length; i++) add(points[i]);
    for (let i = 0; i < this.vertexCount; i++) add(this.colors[i]);
    for (let i = 0; i < this.indexCount; i++) add(this.indices[i]);
    for (const { texture, blendMode, indexSize } of this.runs) {
      add(texture.uid);
      add(versionOf(texture));
      add(blendMode.length); // normal, add и erase разной длины
      add(indexSize);
    }
    return hash;
  }

  collect(renderer: Renderer, instructions: InstructionSet) {
    const { points, colors, indices } = this;
    this.runs.forEach((run, i) => {
      const piece = Object.assign((this.pieces[i] ??= new MeshPiece()), run, { points, colors, indices });
      renderer.renderPipes.batch.addToBatch(piece as unknown as BatchableElement, instructions);
    });
  }

  protected updateBounds() {
    this._bounds.set(0, 0, 0, 0); // размер никому не нужен: холст рисуем целиком
  }
}

// Кисть рисует холст заново, поэтому и сборка каждый раз новая
class BrushPipe {
  static extension = { type: [ExtensionType.WebGLPipes], name: PIPE } as const;
  constructor(private renderer: Renderer) {}

  addRenderable(mesh: BrushMesh, instructions: InstructionSet) {
    mesh.collect(this.renderer, instructions);
  }
  validateRenderable = () => true;
  updateRenderable() {}
  destroy() {}
}

extensions.add({ type: ExtensionType.Batcher, name: BATCHER, ref: BrushBatcher }, BrushPipe);
