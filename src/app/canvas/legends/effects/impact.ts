/** удар: ударная волна, вспышка, тряска, цифра урона */
import { DISPLAY_FONT } from '../../../common/fonts';
import { reducedMotion } from '../../../common/dom';
import { easeOut } from '../motion';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

// k: ход от 0 до 1
export function drawShockwave(c: Canvas, x: number, y: number, radius: number, k: number, color: string) {
  c.save();
  c.globalAlpha *= (1 - k) ** 1.5;
  c.strokeStyle = color;
  c.lineWidth = 2 + 10 * (1 - k);
  c.beginPath();
  c.arc(x, y, Math.max(1, radius * easeOut(k)), 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

export function drawFlash(c: Canvas, width: number, height: number, k: number, color: string) {
  if (reducedMotion()) return;
  c.save();
  c.globalAlpha *= 0.7 * (1 - k) ** 2;
  c.fillStyle = color;
  c.fillRect(0, 0, width, height);
  c.restore();
}

// Сдвиг холста, к концу затихает. Без случайности: на паузе картинка стоит
export function shakeOffset(k: number, power: number): [number, number] {
  if (reducedMotion()) return [0, 0];
  const left = power * (1 - k) ** 2;
  return [Math.sin(k * 71) * left, Math.cos(k * 53) * left];
}

export function drawDamage(c: Canvas, x: number, y: number, points: number, k: number, color: string) {
  c.save();
  c.globalAlpha *= Math.min(1, (1 - k) * 3);
  c.font = `${Math.min(34, 13 + points / 7)}px ${DISPLAY_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 5;
  c.strokeStyle = '#120c16';
  c.fillStyle = color;
  // в пиксельном шрифте нет длинного минуса: Firefox рисует вместо него пустой квадрат
  const top = y - 40 * easeOut(k);
  c.strokeText(`-${points}`, x, top);
  c.fillText(`-${points}`, x, top);
  c.restore();
}
