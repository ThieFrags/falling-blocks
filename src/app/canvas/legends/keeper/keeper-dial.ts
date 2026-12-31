/** Хранитель времени: циферблат на груди. Четыре окошка с записанными ходами и стрелка на текущем */
import type { MoveRecord } from '../../../../domain/arena/mechanics/move-record';
import { DISPLAY_FONT } from '../../../common/fonts';
import { drawBlock } from '../../field/block';
import {
  BRASS,
  DANGER,
  DIAL,
  GHOST,
  GLOW,
  INK,
  IVORY,
  NUMERALS,
  WINDOW,
  miniCells,
  quadrantOf,
  windowAt,
} from './keeper-layout';
import { put } from './keeper-owl';
import { MAX_CRACKS, cracksSprite, gearSprite, rimSprite } from './keeper-sprites';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

export type DialMode = 'record' | 'echo' | 'repeat' | 'rest';

export interface DialLook {
  records: (MoveRecord | null)[]; // null: пустое деление или силуэт ещё летит
  active: number; // деление, на которое показывает стрелка
  mode: DialMode;
  text: string; // что часы делают сейчас
  isStill: boolean; // уменьшенное движение: без мигания
  likely: number | null; // кого выбрали бы часы, если бы пробили сейчас
  doneBefore: number; // деления до этого призрак уже повторил
  hand: number; // градусы от верха по часовой
  isOpen: boolean;
  cracks: number;
  isEmpty: boolean; // шестерни высыпались
  clock: number;
  flash: number; // 0…1 выбранное деление вспыхнуло
  wipe: number | null; // 0…1 запись стирается
}

const MODE_COLOR: Record<DialMode, string> = { record: DANGER, echo: GLOW, repeat: GLOW, rest: IVORY.dark };

function drawInside(c: Canvas, clock: number) {
  c.save();
  c.beginPath();
  c.arc(DIAL.x, DIAL.y, DIAL.face - 2, 0, Math.PI * 2);
  c.clip();
  for (const [x, y, size, speed, color] of [
    [-64, -70, 3, 1, 'dark'],
    [70, 72, 3.2, 1, 'dark'],
    [-74, 66, 2.6, -1.2, 'brass'],
    [68, -74, 2.4, -1.3, 'brass'],
    [0, 86, 1.7, 1.8, 'mint'],
    [0, -88, 1.6, 1.9, 'mint'],
    [0, 0, 2.6, -1, 'brass'],
  ] as const)
    put(c, gearSprite(color), DIAL.x + x, DIAL.y + y, { size, turn: (clock / 1600) * speed });
  c.restore();
}

function drawHand(c: Canvas, degrees: number, color: string) {
  c.save();
  c.translate(DIAL.x, DIAL.y);
  c.rotate((degrees * Math.PI) / 180);
  for (const [style, grow] of [
    [INK, 2],
    [color, 0],
  ] as const) {
    c.fillStyle = style;
    c.fillRect(-2.5 - grow, -84 - grow, 5 + grow * 2, 104 + grow * 2);
    c.beginPath();
    c.moveTo(0, -110 - grow * 1.6);
    c.lineTo(12 + grow, -80 + grow);
    c.lineTo(-12 - grow, -80 + grow);
    c.fill();
  }
  c.restore();
}

function drawWindow(c: Canvas, look: DialLook, sector: number) {
  const { x, y, width, height } = windowAt(sector),
    { cell } = WINDOW,
    isActive = sector === look.active && look.mode !== 'rest',
    isRepeated = look.mode === 'repeat' && sector < look.doneBefore,
    isIdle = (look.mode === 'echo' && !isActive) || isRepeated,
    record = look.records[sector];
  const frame = isActive
    ? look.mode === 'record'
      ? BRASS.light
      : GHOST
    : look.isOpen
      ? '#35596a'
      : BRASS.dark;
  c.fillStyle = INK;
  c.fillRect(x - 5, y - 5, width + 10, height + 10);
  c.fillStyle = frame;
  c.fillRect(x - 3, y - 3, width + 6, height + 6);
  c.fillStyle = '#0a0d1a';
  c.fillRect(x, y, width, height);
  // столбцы те же, что на поле
  c.fillStyle = '#ffffff12';
  for (let i = 0; i < WINDOW.columns; i += 2) c.fillRect(x + i * cell, y, cell, height);
  if (isActive && look.mode !== 'record') {
    c.fillStyle = GLOW + '30';
    c.fillRect(x, y, width, height);
  }
  if (isActive && look.mode === 'record' && !record) {
    // сюда попадёт следующий ход
    c.fillStyle = look.isStill || Math.floor(look.clock / 500) % 2 ? DANGER : '#5a2530';
    c.beginPath();
    c.arc(x + width / 2, y + height / 2, 5, 0, Math.PI * 2);
    c.fill();
  }
  if (record) {
    c.save();
    c.globalAlpha *= isIdle ? 0.5 : 1;
    for (const [bx, by] of miniCells(record, sector)) {
      c.save();
      c.translate(bx, by);
      drawBlock(c, 0, 0, record.look, cell);
      c.restore();
    }
    c.restore();
  }
  if (sector === look.likely && record) {
    // знак опасности в углу окошка
    const [sx] = quadrantOf(sector),
      left = sx > 0 ? x + width - 13 : x + 3;
    c.fillStyle = DANGER;
    c.fillRect(left, y + 2, 10, 13);
    c.fillStyle = '#ffffff';
    c.fillRect(left + 4, y + 4, 2, 5);
    c.fillRect(left + 4, y + 11, 2, 2);
  }
  if (isActive && look.flash > 0) {
    c.save();
    c.globalAlpha *= look.flash;
    c.fillStyle = GHOST;
    c.fillRect(x - 5, y - 5, width + 10, height + 10);
    c.restore();
  }
  if (look.wipe !== null) {
    // окошки гаснут шторкой
    c.fillStyle = GHOST;
    c.fillRect(x, y + height * look.wipe, width, Math.max(0, 3 * (1 - look.wipe)));
  }
}

function drawNumeral(c: Canvas, look: DialLook, sector: number) {
  const [sx, sy] = quadrantOf(sector),
    x = DIAL.x + sx * 84,
    y = DIAL.y + sy * 84,
    isActive = sector === look.active && look.mode !== 'rest';
  c.fillStyle = INK;
  c.beginPath();
  c.arc(x, y, 17, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = isActive ? (look.mode === 'record' ? BRASS.light : GHOST) : IVORY.dark;
  c.beginPath();
  c.arc(x, y, 14, 0, Math.PI * 2);
  c.fill();
  drawRoman(c, sector, x, y, INK, 9);
}

// римские цифры палочками: в шрифте игры их не прочесть
export function drawRoman(c: Canvas, sector: number, x: number, y: number, color: string, size: number) {
  const text = NUMERALS[sector],
    widths = [...text].map(sign => (sign === 'V' ? size : size * 0.3)),
    gap = size * 0.28;
  let left = x - (widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
  c.save();
  c.strokeStyle = color;
  c.lineWidth = Math.max(2, size * 0.28);
  c.beginPath();
  [...text].forEach((sign, i) => {
    const w = widths[i];
    if (sign === 'V') {
      c.moveTo(left, y - size / 2);
      c.lineTo(left + w / 2, y + size / 2);
      c.lineTo(left + w, y - size / 2);
    } else {
      c.moveTo(left + w / 2, y - size / 2);
      c.lineTo(left + w / 2, y + size / 2);
    }
    left += w + gap;
  });
  c.stroke();
  c.restore();
}

export function drawDial(c: Canvas, look: DialLook) {
  put(c, rimSprite(look.isOpen), DIAL.x, DIAL.y);
  if (look.isOpen && !look.isEmpty) drawInside(c, look.clock);
  // под окошками: силуэты должны читаться и на разбитых часах
  if (!look.isOpen && look.cracks) put(c, cracksSprite(Math.min(MAX_CRACKS, look.cracks)), DIAL.x, DIAL.y);
  drawHand(c, look.hand, look.isOpen ? GLOW : '#8e2f3c');
  for (let sector = 0; sector < NUMERALS.length; sector++) {
    drawWindow(c, look, sector);
    drawNumeral(c, look, sector);
  }
  // ось и подпись, что часы делают сейчас
  c.fillStyle = INK;
  c.beginPath();
  c.arc(DIAL.x, DIAL.y, 10, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = MODE_COLOR[look.mode];
  c.beginPath();
  c.arc(DIAL.x, DIAL.y, 6.5, 0, Math.PI * 2);
  c.fill();
  c.font = `12px ${DISPLAY_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const half = c.measureText(look.text).width / 2 + 6;
  c.fillStyle = INK;
  c.fillRect(DIAL.x - half, DIAL.y + 65, half * 2, 21);
  c.fillStyle = look.mode === 'record' ? '#ffb3ba' : GHOST;
  c.fillText(look.text, DIAL.x, DIAL.y + 76);
}
