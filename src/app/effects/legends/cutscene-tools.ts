/** инструменты заставок: камера по облику босса, надписи, вспышки, осколки */
import type { AnyBattle } from '../../../domain/arena/battle';
import type { LegendScenery, LegendView } from '../../canvas/legends/legend-view';
import { easeIn, easeOut, mix, portion } from '../../canvas/legends/motion';
import { reducedMotion } from '../../common/dom';

// Всё считается из доли k: заставку можно остановить на любом кадре, а случайность берётся из номера частицы
export interface Shot {
  c: CanvasRenderingContext2D;
  w: number;
  h: number;
  k: number; // от 0 до 1
  time: number; // мс с начала
  view: LegendView;
  scenery: LegendScenery;
  battle: AnyBattle;
  name: string;
  line: string;
  field: Camera; // кадр, в котором картинка ложится точно на поле боя
}

// точка облика в центре экрана и сколько пикселей экрана в одной его точке
export interface Camera {
  x: number;
  y: number;
  zoom: number;
  angle?: number;
}

export const mixCamera = (a: Camera, b: Camera, k: number): Camera => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  zoom: a.zoom * (b.zoom / a.zoom) ** k, // масштаб меняется в разы, поэтому степенью
  angle: mix(a.angle ?? 0, b.angle ?? 0, k),
});

export function drawView({ c, w, h, view, scenery, battle }: Shot, camera: Camera) {
  c.save();
  c.translate(w / 2, h / 2);
  c.rotate(camera.angle ?? 0);
  c.scale(camera.zoom, camera.zoom);
  c.translate(-camera.x, -camera.y);
  c.beginPath();
  c.rect(0, 0, view.size.width, view.size.height);
  c.clip();
  scenery.draw(c, battle);
  c.restore();
}

// постоянное «случайное» число от 0 до 1 для частицы i; salt: какое по счёту
export function noise(i: number, salt = 0) {
  const v = Math.sin(i * 127.1 + salt * 311.7 + 17.3) * 43758.5453;
  return v - Math.floor(v);
}

export function fill({ c, w, h }: Shot, color: string, alpha = 1) {
  if (alpha <= 0) return;
  c.globalAlpha = Math.min(1, alpha);
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 1;
}

// дрожь камеры после удара; k: сколько прошло от удара, от 0 до 1
export function shaken(shot: Shot, camera: Camera, k: number, power: number): Camera {
  if (k <= 0 || k >= 1 || reducedMotion()) return camera;
  const s = (power * (1 - k) ** 2) / camera.zoom,
    step = Math.floor(shot.time / 28);
  return { ...camera, x: camera.x + (noise(step) - 0.5) * s, y: camera.y + (noise(step, 1) - 0.5) * s };
}

export const flash = (shot: Shot, color: string, k: number, power = 1) =>
  k > 0 && k < 1 && fill(shot, color, (reducedMotion() ? 0.3 : 1) * power * (1 - k) ** 2);

// чёрные полосы кино сверху и снизу
export function bars({ c, w, h }: Shot, open: number) {
  const size = Math.round(h * 0.11 * open);
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, size);
  c.fillRect(0, h - size, w, size);
}

const DISPLAY = '"Press Start 2P", "Golos Text Variable", system-ui, sans-serif',
  TEXT = '"Golos Text Variable", system-ui, sans-serif';

// размер шрифта, при котором надпись занимает не больше share ширины
export function fitFont(c: CanvasRenderingContext2D, text: string, width: number, max: number) {
  c.font = `600 ${max}px ${DISPLAY}`;
  const size = Math.floor(Math.min(max, (max * width) / c.measureText(text).width));
  c.font = `600 ${size}px ${DISPLAY}`;
  return size;
}

export function letter(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  c.fillStyle = '#000';
  c.fillText(text, x, y + size * 0.13);
  c.fillStyle = color;
  c.fillText(text, x, y);
}

// имя с ударом: влетает огромным и садится на место; k: от удара до ухода
export function slamName(shot: Shot, y: number, color: string, k: number) {
  if (k <= 0 || k >= 1) return;
  const { c, w, h } = shot,
    land = portion(k, 0, 0.12),
    text = shot.name.toUpperCase();
  c.save();
  c.globalAlpha = Math.min(1, land * 3) * (1 - portion(k, 0.9, 1));
  c.translate(w / 2, h * y);
  const scale = mix(reducedMotion() ? 1 : 3.2, 1, easeOut(land)) * (1 + 0.04 * k);
  c.scale(scale, scale);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const size = fitFont(c, text, w * 0.8, h * 0.13);
  letter(c, text, 0, 0, size, color);
  c.restore();
}

// реплика босса печатается по буквам на нижней полосе
export function subtitle({ c, w, h, line }: Shot, k: number) {
  if (k <= 0 || k >= 1) return;
  c.save();
  c.globalAlpha = 1 - portion(k, 0.92, 1);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `500 ${Math.round(Math.min(h * 0.036, w * 0.024))}px ${TEXT}`;
  c.fillStyle = '#fff';
  c.fillText(line.slice(0, Math.ceil(line.length * portion(k, 0.05, 0.5))), w / 2, h * 0.945);
  c.restore();
}

// лучи из точки, медленно вращаются
export function rays(
  { c, w, h, time }: Shot,
  x: number,
  y: number,
  color: string,
  alpha: number,
  count = 18,
) {
  if (alpha <= 0) return;
  c.save();
  c.translate(x, y);
  c.rotate(reducedMotion() ? 0 : time / 9000);
  c.globalAlpha = alpha;
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = color;
  const far = Math.hypot(w, h);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2,
      half = (0.35 + 0.65 * noise(i)) * (Math.PI / count) * 0.8;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a - half) * far, Math.sin(a - half) * far);
    c.lineTo(Math.cos(a + half) * far, Math.sin(a + half) * far);
    c.fill();
  }
  c.restore();
}

// кольцо ударной волны
export function ring(
  { c }: Shot,
  x: number,
  y: number,
  radius: number,
  color: string,
  k: number,
  width = 14,
) {
  if (k <= 0 || k >= 1) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 1 - k;
  c.strokeStyle = color;
  c.lineWidth = Math.max(1, width * (1 - k));
  c.beginPath();
  c.arc(x, y, Math.max(1, radius * easeOut(k)), 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

// искры разлетаются из точки и гаснут
export function burst(
  shot: Shot,
  x: number,
  y: number,
  colors: string[],
  k: number,
  count = 90,
  reach = 0.7,
) {
  if (k <= 0 || k >= 1) return;
  const { c, w, h } = shot,
    far = Math.hypot(w, h) * reach;
  c.save();
  c.globalAlpha = 1 - easeIn(k);
  for (let i = 0; i < count; i++) {
    const a = noise(i) * Math.PI * 2,
      r = far * easeOut(k) * (0.15 + 0.85 * noise(i, 1)),
      size = Math.max(2, (3 + noise(i, 2) * 9) * (1 - k * 0.7));
    c.fillStyle = colors[i % colors.length];
    c.fillRect(
      x + Math.cos(a) * r - size / 2,
      y + Math.sin(a) * r + far * 0.12 * k * k - size / 2,
      size,
      size,
    );
  }
  c.restore();
}

// цвет #rrggbb с прозрачностью
export const tint = (hex: string, alpha: number) =>
  hex +
  Math.round(255 * Math.min(1, Math.max(0, alpha)))
    .toString(16)
    .padStart(2, '0');

export { easeIn, easeInOut, easeOut, mix, portion, pulse } from '../../canvas/legends/motion';
