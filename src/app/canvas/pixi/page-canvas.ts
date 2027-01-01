/** холсты страницы: рисует их PixiJS на видеокарте, а без неё сам холст */
import { load, save } from '../../../domain/ports/saves';
import type { Painter, PixiPainter } from './renderer';

export const graphics = {
  isWanted: true, // выключает сам игрок в настройках
  isOnGpu: false, // рисует видеокарта; пока PixiJS грузится, рисует сам холст
  hasFailed: false, // видеокарты нет или она отказала: об этом пишут настройки
  isSlow: false, // видеокарта есть, но браузер долго забирает с неё картинку: холст быстрее
};

const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render/i;
const SLOW_COPY_MS = 2; // в кадре таких копий несколько, а весь кадр 16 мс
const LARGE_CANVAS_POINTS = 1_000_000; // поле меньше, эффекты на всю страницу больше

// У маленьких холстов и холстов во всю страницу своя PixiJS: иначе поле платило бы за площадь всей страницы
let painters: { small: PixiPainter; large: PixiPainter } | null = null;
let isLoading = false;

// Видеокарту может изображать процессор, и это в десятки раз медленнее обычного холста: такую не берём.
// Проверкам годится и она, им нужна картинка, а не скорость: blocks-gpu = always
let takesAnyGpu = false;

// у стендов хранилища игры нет, они передают wish сами
export function loadGraphics(wish = load('gpu')) {
  graphics.isWanted = wish !== 'off';
  takesAnyGpu = wish === 'always';
  void start();
}

export function toggleGraphics() {
  graphics.isWanted = !graphics.isWanted;
  save('gpu', graphics.isWanted ? 'on' : 'off');
  if (graphics.isWanted) void start();
  else stop();
}

function hasRealGpu() {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  // браузер признаётся не всегда, поэтому смотрим ещё и на название видеокарты
  const info = gl.getExtension('WEBGL_debug_renderer_info'),
    name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !SOFTWARE_GPU.test(name);
}

// Библиотека большая и грузится отдельно. Игра её не ждёт: первые кадры рисует холст, картинка та же
async function start() {
  if (!graphics.isWanted || painters || isLoading) return;
  graphics.isSlow = false;
  graphics.hasFailed = !takesAnyGpu && !hasRealGpu();
  if (graphics.hasFailed) return;
  isLoading = true;
  try {
    const { createPixiPainter } = await import('./renderer');
    painters = { small: await createPixiPainter(), large: await createPixiPainter() };
    graphics.isSlow = !takesAnyGpu && painters.large.copyMs() > SLOW_COPY_MS;
    if (graphics.isWanted && !graphics.isSlow) graphics.isOnGpu = true;
    else stop();
  } catch (error) {
    fail(error);
  }
  isLoading = false;
}

function stop() {
  painters?.small.destroy();
  painters?.large.destroy();
  painters = null;
  graphics.isOnGpu = false;
}

function fail(error: unknown) {
  console.warn('PixiJS не справилась, рисуем на обычном холсте', error);
  graphics.hasFailed = true;
  stop();
}

const painterOf = ({ width, height }: HTMLCanvasElement) =>
  painters && (width * height > LARGE_CANVAS_POINTS ? painters.large : painters.small);

// Нарисовать холст заново: он уже чистый, настройки кисти обычные
export function paintCanvas(canvas: HTMLCanvasElement, draw: Painter) {
  const pixi = painterOf(canvas);
  // видеокарта пропала: пока она не вернётся, рисует холст
  if (pixi && !pixi.isLost()) {
    const show = pixi.record(canvas, draw); // ошибка в самом рисунке не вина видеокарты
    try {
      show();
      return;
    } catch (error) {
      fail(error);
    }
  }
  const c = canvas.getContext('2d')!;
  c.reset();
  draw(c);
  pixi?.forget(canvas);
}

export function clearCanvas(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, canvas.width, canvas.height);
  painterOf(canvas)?.forget(canvas);
}
