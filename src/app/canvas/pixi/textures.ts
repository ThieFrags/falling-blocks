/** картинки для видеокарты: спрайты с маленьких холстов, градиенты и надписи */
import { ImageSource, Texture, type WebGLRenderer } from 'pixi.js';
import { el } from '../../common/dom';
import { paintedTimes } from './repaint';

const UNUSED_MS = 20_000; // не рисовали столько времени: память видеокарты освобождаем
const SWEEP_MS = 5000;
const GRADIENT_SIZE = 256;
const PICTURE = /\p{Extended_Pictographic}/u;

interface Entry {
  usedAt: number;
  // Один холст за кадр могут перерисовать и показать дважды, как глаза Близнецов: каждому рисунку своя картинка
  shots: { texture: Texture<ImageSource>; painted: number; frame: number }[];
}

function textureOf(canvas: HTMLCanvasElement, isSmooth: boolean) {
  const source = new ImageSource({ resource: canvas, scaleMode: isSmooth ? 'linear' : 'nearest' });
  source.autoGarbageCollect = false; // убираем сами, см. sweep
  return new Texture({ source });
}

export interface TextLook {
  text: string;
  font: string;
  align: CanvasTextAlign;
  baseline: CanvasTextBaseline;
  color: string; // цвет нужен только картинкам-смайликам, остальное подкрашивает видеокарта
  stroke: { width: number; join: CanvasLineJoin; cap: CanvasLineCap } | null;
  scale: number;
  shiftX: number; // доли точки экрана: буквы встают ровно туда же, куда их поставил бы холст
  shiftY: number;
}
export interface TextPicture {
  texture: Texture;
  left: number; // от точки, где стоит надпись, до угла картинки, в точках экрана
  top: number;
  width: number;
  height: number;
  isTinted: boolean;
}

export type Stops = [at: number, color: string][];

export function createTextures(renderer: WebGLRenderer) {
  const smooth = new Map<HTMLCanvasElement, Entry>(),
    sharp = new Map<HTMLCanvasElement, Entry>(),
    made = new Map<string, TextPicture & { usedAt: number }>();
  let now = 0,
    frame = 0,
    sweptAt = 0;

  function ofCanvas(canvas: HTMLCanvasElement, isSmooth: boolean): Texture {
    const known = isSmooth ? smooth : sharp,
      painted = paintedTimes(canvas);
    let entry = known.get(canvas);
    if (!entry) known.set(canvas, (entry = { usedAt: now, shots: [] }));
    entry.usedAt = now;
    const { width, height } = canvas,
      fits = ({ source }: Texture) => source.pixelWidth === width && source.pixelHeight === height,
      { shots } = entry;
    let shot = shots.find(one => one.painted === painted && fits(one.texture));
    if (!shot) {
      shot = shots.find(old => old.frame !== frame);
      if (shot) {
        const { source } = shot.texture;
        if (fits(shot.texture)) source.update();
        else source.resize(width, height);
      } else shots.push((shot = { texture: textureOf(canvas, isSmooth), painted, frame }));
      shot.painted = painted;
      versions.set(shot.texture, versionOf(shot.texture) + 1);
      renderer.texture.getGlSource(shot.texture.source); // отправить сейчас: холст могут перерисовать до конца кадра
    }
    shot.frame = frame;
    return shot.texture;
  }

  // картинка по ключу: одинаковые надписи и градиенты рисуем один раз
  function keep(key: string, make: () => TextPicture): TextPicture {
    let entry = made.get(key);
    if (!entry) {
      entry = { ...make(), usedAt: now };
      made.set(key, entry);
    }
    entry.usedAt = now;
    return entry;
  }

  function gradient(key: string, isRadial: boolean, inner: number, stops: Stops): Texture {
    return keep(key, () => {
      const canvas = el('canvas'),
        half = GRADIENT_SIZE / 2;
      canvas.width = GRADIENT_SIZE;
      canvas.height = isRadial ? GRADIENT_SIZE : 1;
      const c = canvas.getContext('2d')!,
        fill = isRadial
          ? c.createRadialGradient(half, half, inner * half, half, half, half)
          : c.createLinearGradient(0.5, 0, GRADIENT_SIZE - 0.5, 0);
      for (const [at, color] of stops) fill.addColorStop(at, color);
      c.fillStyle = fill;
      c.fillRect(0, 0, canvas.width, canvas.height);
      const { width, height } = canvas;
      return { texture: textureOf(canvas, true), left: 0, top: 0, width, height, isTinted: false };
    }).texture;
  }

  function text(look: TextLook): TextPicture | null {
    const isTinted = !PICTURE.test(look.text),
      { stroke, scale } = look,
      key = [
        look.text,
        look.font,
        look.align,
        look.baseline,
        isTinted ? '' : look.color,
        stroke && `${stroke.width} ${stroke.join} ${stroke.cap}`,
        scale.toFixed(3),
        look.shiftX,
        look.shiftY,
      ].join('|');
    const picture = keep(key, () => {
      const canvas = el('canvas'),
        c = canvas.getContext('2d')!;
      const setup = () => {
        Object.assign(c, { font: look.font, textAlign: look.align, textBaseline: look.baseline });
        c.fillStyle = c.strokeStyle = isTinted ? '#fff' : look.color;
        if (stroke) Object.assign(c, { lineWidth: stroke.width, lineJoin: stroke.join, lineCap: stroke.cap });
      };
      setup();
      const size = c.measureText(look.text),
        // острые углы обводки торчат дальше её толщины
        pad = 2 + (stroke ? stroke.width * (stroke.join === 'miter' ? 2 : 0.5) * scale : 0),
        left = Math.floor(-size.actualBoundingBoxLeft * scale - pad),
        top = Math.floor(-size.actualBoundingBoxAscent * scale - pad),
        width = Math.ceil(size.actualBoundingBoxRight * scale + pad) - left,
        height = Math.ceil(size.actualBoundingBoxDescent * scale + pad) - top;
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      setup(); // новый размер сбрасывает настройки холста
      c.setTransform(scale, 0, 0, scale, look.shiftX - left, look.shiftY - top);
      if (stroke) c.strokeText(look.text, 0, 0);
      else c.fillText(look.text, 0, 0);
      return {
        texture: textureOf(canvas, true),
        left,
        top,
        width: canvas.width,
        height: canvas.height,
        isTinted,
      };
    });
    return picture;
  }

  // сколько раз обновляли картинку: по ней видно, что рисунок изменился
  const versions = new WeakMap<Texture, number>();
  const versionOf = (texture: Texture) => versions.get(texture) ?? 0;

  // перед каждым рисунком
  function begin(time: number) {
    now = time;
    frame++;
    if (time - sweptAt < SWEEP_MS) return;
    sweptAt = time;
    for (const known of [smooth, sharp])
      for (const [key, { usedAt, shots }] of known) {
        if (time - usedAt < UNUSED_MS) continue;
        for (const { texture } of shots) texture.destroy(true);
        known.delete(key);
      }
    for (const [key, { usedAt, texture }] of made) {
      if (time - usedAt < UNUSED_MS) continue;
      texture.destroy(true);
      made.delete(key);
    }
  }

  // шрифт догрузился: надписи, нарисованные запасным, больше не нужны
  function forgetTexts() {
    for (const { texture } of made.values()) texture.destroy(true);
    made.clear();
  }

  return { ofCanvas, gradient, text, begin, versionOf, forgetTexts };
}
export type Textures = ReturnType<typeof createTextures>;
