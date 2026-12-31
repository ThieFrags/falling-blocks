/** Близнецы: подсказки игроку. Полоса в центре, места посадки, здоровье, терпение и круг пар */
import type { Side } from '../../../../domain/arena/mechanics/split-field';
import type { Flyer } from '../../../../domain/arena/flight';
import { flyerCells } from '../../../../domain/arena/flight';
import {
  CIRCLE_MOVES,
  TWINS_PHASE,
  type TwinsBattle,
  isPairTurn,
} from '../../../../domain/mechanics/legends/twins/twins-battle';
import { reducedMotion } from '../../../common/dom';
import { DISPLAY_FONT } from '../../../common/fonts';
import { outlineCells } from '../arena-painter';
import { CELL, MIDDLE, SIZE, WELL, edgeOf, inward } from './twins-layout';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

export const EYE_ACCENT: Record<Side, string> = { up: '#ffc23f', down: '#b987ff' };
const ALARM = '#ff5d6c';
const URGENT_SHARE = 0.3; // столько времени осталось, и полоса краснеет

// мигание предупреждений от −1 до 1; при уменьшенном движении они просто горят
export const beat = (time: number, speed: number) => (reducedMotion() ? 1 : Math.sin(time * speed));

const arrow = (c: Canvas, x: number, y: number, side: Side, size = 3, dot = size) => {
  // стрелка из квадратиков, острый конец смотрит на глаз
  const step = inward(side) * size;
  for (let row = 0; row < 3; row++)
    for (const hand of [-1, 1]) c.fillRect(x + hand * row * size - dot / 2, y + row * step, dot, dot);
};

// Светлая полоса, где ждёт фигура. Её края сходятся к середине: столько ещё можно думать
export function drawBand(c: Canvas, { wait, phase, status }: TwinsBattle, time: number, favourite: Side) {
  const { x, width } = WELL;
  c.fillStyle = '#fff3d61c';
  c.fillRect(x, MIDDLE - CELL, width, CELL * 2);
  c.fillStyle = '#fff3d640';
  for (const side of [-1, 1]) c.fillRect(x, MIDDLE + side * CELL - 1, width, 2);
  if (status !== 'play') return;
  if (!wait) {
    if (phase !== TWINS_PHASE.rage) return;
    c.fillStyle = EYE_ACCENT[favourite];
    c.globalAlpha = 0.5;
    for (const hand of [-1, 1]) arrow(c, SIZE.width / 2 + hand * 100, MIDDLE, favourite);
    c.globalAlpha = 1;
    return;
  }
  const share = wait.left / wait.limit,
    isUrgent = share < URGENT_SHARE;
  c.fillStyle = isUrgent && beat(time, 0.014) > 0 ? ALARM : '#fff3d6';
  for (const side of [-1, 1])
    c.fillRect(x + (width * (1 - share)) / 2, MIDDLE + side * CELL - 2, width * share, 4);
  // сюда полетит по пробелу или сама
  c.fillStyle = EYE_ACCENT[favourite];
  const run = reducedMotion() ? 2 : Math.floor(time / 160) % 3;
  for (const hand of [-1, 1])
    for (let i = 0; i < 3; i++) {
      c.globalAlpha = i === run ? 1 : 0.35;
      arrow(c, SIZE.width / 2 + hand * 158, MIDDLE - inward(favourite) * (i * 13 - 8), favourite, 4);
    }
  c.globalAlpha = 1;
}

// У верхнего глаза контур сплошной, у нижнего пунктир: различаются и без цвета
export function drawTarget(c: Canvas, landing: Flyer, side: Side) {
  const cells = flyerCells(landing);
  c.save();
  c.globalAlpha = 0.2;
  c.fillStyle = landing.look;
  for (const [x, y] of cells) c.fillRect(x * CELL, y * CELL, CELL, CELL);
  c.restore();
  outlineCells(c, cells, CELL, '#0a0d1a', { width: 5 });
  outlineCells(c, cells, CELL, EYE_ACCENT[side], side === 'up' ? {} : { dash: [6, 4] });
}

// следующий ход без внимания вытолкнет постройку: край поля предупреждает заранее
export function drawThreat(c: Canvas, side: Side, time: number) {
  const glow = 0.5 + 0.5 * beat(time, 0.007),
    y = edgeOf(side),
    step = inward(side);
  c.save();
  c.globalAlpha = 0.35 + glow * 0.5;
  c.fillStyle = ALARM;
  c.fillRect(WELL.x, step > 0 ? y : y - 5, WELL.width, 5);
  // тёмная подложка: иначе на цветных блоках стрелок не видно
  for (const [color, spread] of [
    ['#120c16', 8],
    [ALARM, 4],
  ] as const) {
    c.fillStyle = color;
    for (let i = 0; i < 5; i++)
      arrow(
        c,
        WELL.x + (i + 0.5) * (WELL.width / 5),
        y + step * (18 + glow * 5) - (spread - 4) / 2,
        side === 'up' ? 'down' : 'up',
        4,
        spread,
      );
  }
  c.restore();
}

const BAR = { width: 92, height: 12 };
const besideEye = (side: Side) => (side === 'up' ? 60 : SIZE.height - 60 - BAR.height);

export function drawEyeHealth(c: Canvas, side: Side, hp: number, maxHp: number, shown: number) {
  const x = SIZE.width - BAR.width - 6,
    y = besideEye(side);
  c.fillStyle = '#120c16';
  c.fillRect(x - 3, y - 3, BAR.width + 6, BAR.height + 6);
  c.fillStyle = '#2b2233';
  c.fillRect(x, y, BAR.width, BAR.height);
  c.fillStyle = '#ffffff'; // только что снятое ещё белое
  c.fillRect(x, y, BAR.width * (shown / maxHp), BAR.height);
  c.fillStyle = EYE_ACCENT[side];
  c.fillRect(x, y, BAR.width * (hp / maxHp), BAR.height);
  c.fillStyle = '#00000040';
  c.fillRect(x, y + BAR.height - 4, BAR.width, 4);
  label(c, hp ? String(hp) : 'закрыт', x + BAR.width, side === 'up' ? y - 12 : y + BAR.height + 13, 'right');
}

function label(c: Canvas, text: string, x: number, y: number, align: CanvasTextAlign) {
  c.font = `11px ${DISPLAY_FONT}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.lineWidth = 4;
  c.strokeStyle = '#120c16';
  c.fillStyle = '#f4e9dc';
  c.strokeText(text, x, y);
  c.fillText(text, x, y);
}

// Ряд маленьких век: каждый обойдённый ход открывает ещё одно
export function drawPatience(c: Canvas, side: Side, count: number, limit: number, time: number) {
  const y = besideEye(side) + BAR.height / 2;
  c.fillStyle = '#120c16';
  c.fillRect(3, y - 9, limit * 22 + 4, 18);
  for (let i = 0; i < limit; i++) {
    const x = 16 + i * 22,
      isLast = count === limit - 1 && beat(time, 0.01) > 0;
    if (i >= count) {
      c.fillStyle = '#6d5f70';
      c.fillRect(x - 8, y - 1, 16, 3);
      continue;
    }
    c.fillStyle = isLast ? ALARM : '#f1e6dc';
    c.fillRect(x - 8, y - 2, 16, 4);
    c.fillRect(x - 5, y - 5, 10, 10);
    c.fillStyle = isLast ? '#ffffff' : EYE_ACCENT[side];
    c.fillRect(x - 3, y - 3, 6, 6);
    c.fillStyle = '#120c16';
    c.fillRect(x - 1, y - 2, 2, 4);
  }
}

// Круг второй фазы: какие ходы впереди, пары или обычные
export function drawCircle(c: Canvas, circle: number) {
  const step = 26,
    top = MIDDLE - ((CIRCLE_MOVES - 1) * step) / 2;
  for (let i = 0; i < CIRCLE_MOVES; i++) {
    const y = top + i * step,
      x = 44,
      isNow = i === circle;
    c.globalAlpha = i < circle ? 0.25 : isNow ? 1 : 0.6;
    c.fillStyle = '#120c16';
    c.fillRect(x - 19, y - 11, 38, 22);
    if (isNow) {
      c.fillStyle = '#fff3d6';
      c.fillRect(x - 25, y - 4, 4, 8);
    }
    if (isPairTurn(i))
      (['up', 'down'] as const).forEach((side, j) => {
        c.fillStyle = EYE_ACCENT[side];
        c.fillRect(x - 15 + j * 17, y - 6, 12, 12);
        c.fillStyle = '#120c16';
        arrow(c, x - 9 + j * 17, y - inward(side) * 3 - 1, side, 2);
      });
    else {
      c.fillStyle = '#f1e6dc';
      c.fillRect(x - 6, y - 6, 12, 12);
    }
  }
  c.globalAlpha = 1;
}
