/** PixiJS в деле: один на всю игру. Импортировать только лениво, см. page-canvas */
import { Container, Ticker, WebGLRenderer } from 'pixi.js';
import { el } from '../../common/dom';
import type { PageBrush } from './brush';
import { BrushMesh } from './mesh';
import { PixiBrush } from './pixi-brush';
import { markRepainted } from './repaint';
import { createTextures } from './textures';

interface Layer {
  stage: Container;
  mesh: BrushMesh;
  brush: PixiBrush;
  size: { width: number; height: number };
}

const COPIES_TRIED = 5;
const COPIES_TOO_LONG_MS = 50; // уже ясно, что медленно: дальше не меряем

export type Painter = (c: PageBrush) => void;

export interface PixiPainter {
  // запомнить рисунок; вернувшаяся функция покажет его на странице
  record: (canvas: HTMLCanvasElement, draw: Painter) => () => void;
  forget: (canvas: HTMLCanvasElement) => void; // холст стёрли мимо PixiJS
  isLost: () => boolean;
  copyMs: () => number; // сколько стоит показать на странице один кадр во всё окно
  destroy: () => void;
}

// Холстов на странице много, а видеокарта пускает к себе немного. Поэтому рисуем всё на одном невидимом
// и копируем на страницу: порядок слоёв и вёрстка остаются прежними.
export async function createPixiPainter(): Promise<PixiPainter> {
  // У PixiJS свой счётчик кадров. Нам он не нужен: рисует игровой цикл.
  Ticker.system.autoStart = false;
  Ticker.system.stop();
  const renderer = new WebGLRenderer();
  await renderer.init({
    width: 1,
    height: 1,
    backgroundAlpha: 0,
    antialias: true,
    gcActive: false, // картинки убираем сами, см. textures
    skipExtensionImports: true, // без событий, доступности и фильтров
  });
  const textures = createTextures(renderer);
  document.fonts.addEventListener('loadingdone', textures.forgetTexts);

  function render({ stage, mesh, size }: Layer) {
    // самому большому холсту должно хватить места; меньшие занимают левый верхний угол
    const [width, height] = [Math.max(renderer.width, size.width), Math.max(renderer.height, size.height)];
    if (width !== renderer.width || height !== renderer.height) renderer.resize(width, height);
    mesh.refresh();
    renderer.render(stage);
  }

  function copyTo(c: CanvasRenderingContext2D, { width, height }: Layer['size']) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'copy'; // вместе с пустотой: прошлый кадр стирается
    c.drawImage(renderer.canvas, 0, 0, width, height, 0, 0, width, height);
    c.globalCompositeOperation = 'source-over';
  }

  const taken = el('canvas');
  function snapshot(layer: Layer) {
    render(layer);
    Object.assign(taken, layer.size);
    copyTo(taken.getContext('2d')!, layer.size);
    markRepainted(taken);
    return taken;
  }

  function createLayer(): Layer {
    const stage = new Container(),
      mesh = new BrushMesh(),
      layer = { stage, mesh, size: { width: 0, height: 0 } } as Layer;
    layer.brush = new PixiBrush(mesh, textures, () => snapshot(layer));
    stage.addChild(mesh);
    return layer;
  }

  // В Firefox копия может идти через память процессора, и тогда она дороже самого рисунка.
  // Браузер ждёт её на месте, поэтому время видно обычными часами.
  function copyMs() {
    const canvas = Object.assign(el('canvas'), { width: innerWidth, height: innerHeight }),
      c = canvas.getContext('2d')!,
      layer = createLayer();
    layer.size = { width: canvas.width, height: canvas.height };
    let [spent, copies] = [0, 0];
    // первая копия не в счёт: браузер только готовится
    for (let i = 0; i <= COPIES_TRIED && spent < COPIES_TOO_LONG_MS; i++) {
      layer.brush.reset();
      layer.brush.fillRect(i, 0, canvas.width, canvas.height); // каждый раз новый кадр, иначе браузер отдаст прошлый
      render(layer);
      const start = performance.now();
      copyTo(c, layer.size);
      if (!i) continue;
      spent += performance.now() - start;
      copies++;
    }
    layer.stage.destroy({ children: true });
    return spent / copies;
  }

  const shown = new WeakMap<HTMLCanvasElement, string>();

  // Эффект по ходу рисования может изменить игру, а та сразу перерисует окно: у вложенного рисунка своя кисть
  const layers: Layer[] = [];
  let depth = 0;

  return {
    record(canvas, draw) {
      const layer = (layers[depth] ??= createLayer());
      layer.size = { width: canvas.width, height: canvas.height };
      textures.begin(performance.now());
      layer.brush.reset();
      depth++;
      try {
        draw(layer.brush);
      } finally {
        depth--;
      }
      return () => {
        const { width, height } = layer.size;
        if (!width || !height) return;
        const print = `${layer.mesh.fingerprint(textures.versionOf)} ${width}×${height}`;
        if (shown.get(canvas) === print) return; // на холсте уже это
        render(layer);
        copyTo(canvas.getContext('2d')!, layer.size);
        shown.set(canvas, print);
      };
    },
    forget: canvas => void shown.delete(canvas),
    isLost: () => renderer.context.isLost,
    copyMs,
    destroy() {
      document.fonts.removeEventListener('loadingdone', textures.forgetTexts);
      for (const { stage } of layers) stage.destroy({ children: true });
      renderer.destroy();
    },
  };
}
