/** Магнитуда: прибор на спинке подковы, отсчёт у края поля и запас кирок */
import { DISPLAY_FONT } from '../../../common/fonts';
import { easeOut } from '../motion';
import { RAMPS, sprite } from './magnet-body';
import { DIAL, FIELD, PIXEL, SIZE } from './magnitude-layout';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;

const DIAL_SIZE = 44;
const dialSprite = () =>
  sprite('dial', DIAL_SIZE, DIAL_SIZE, p => {
    const m = DIAL_SIZE / 2;
    p.oval(m, m, 18, 18, RAMPS.steel[2]);
    p.oval(m - 1, m - 1, 16.5, 16.5, RAMPS.steel[1]);
    p.oval(m, m, 14, 14, '#241a2c');
    p.oval(m, m + 1, 13, 12.5, '#f3ead2');
    p.arc(m, m + 1, 12, 210, 330, 3, RAMPS.top[1]);
    p.arc(m, m + 1, 12, 30, 150, 3, RAMPS.bottom[1]);
    for (const a of [0, 45, 135, 180, 225, 315])
      p.dot(
        m + Math.cos((a * Math.PI) / 180) * 15.5,
        m + Math.sin((a * Math.PI) / 180) * 15.5,
        RAMPS.steel[4],
      );
  });

// up: 1 стрелка смотрит вверх, 0 вниз
export function drawDial(c: Canvas, up: number, isUrgent: boolean) {
  const [x, y] = DIAL,
    size = DIAL_SIZE * PIXEL,
    angle = (up * 2 - 1) * (-Math.PI / 2) * 0.86;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(dialSprite(), x - size / 2, y - size / 2, size, size);
  c.translate(x, y + 2);
  c.rotate(angle);
  c.fillStyle = isUrgent ? '#d3152b' : '#1b1420';
  c.fillRect(-6, -2, 28, 4);
  c.fillRect(-6, -6, 12, 12);
  c.fillStyle = '#ffffff';
  c.fillRect(-3, -3, 3, 3);
  c.restore();
}

// лесенка у правого края: сколько фигур осталось до смены
export function drawSteps(c: Canvas, left: number, every: number, to: number) {
  const x = FIELD.x + FIELD.width + 10,
    gap = 16,
    middle = SIZE.height / 2;
  for (let i = 0; i < every; i++) {
    const y = middle + (i - (every - 1) / 2) * gap,
      isLit = (to < 0 ? i : every - 1 - i) < left;
    c.fillStyle = '#120c16';
    c.fillRect(x - 2, y - 6, 14, 12);
    c.fillStyle = isLit ? (left <= 2 ? '#ffc23a' : '#8fd4f5') : '#2c2a3a';
    c.fillRect(x, y - 4, 10, 8);
    if (isLit) {
      c.fillStyle = '#ffffff90';
      c.fillRect(x, y - 4, 10, 2);
    }
  }
}

// Большая цифра со стрелкой туда, куда всё улетит. to: −1 вверх, 1 вниз; k: только что сменилась
export function drawCountdown(c: Canvas, left: number, to: number, time: number, k: number | null) {
  const x = FIELD.x + FIELD.width + 46,
    y = SIZE.height / 2,
    pop = k === null ? 1 : 1 + 1.5 * (1 - easeOut(k)),
    color = left > 1 ? '#ffc23a' : '#ff5148';
  c.save();
  c.translate(x, y);
  // шевроны бегут в сторону будущего полюса
  for (let i = 0; i < 4; i++) {
    const run = (time / 420 + i / 4) % 1,
      ahead = (34 + run * 58) * to;
    c.globalAlpha = Math.sin(run * Math.PI);
    c.fillStyle = color;
    for (let s = 0; s < 6; s++)
      for (const side of [-1, 1]) c.fillRect(side * s * 3 - 2, ahead - s * 3 * to - 3, 4, 7);
  }
  c.globalAlpha = 1;
  c.scale(pop, pop);
  c.font = `38px ${DISPLAY_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 8;
  c.lineJoin = 'round';
  c.strokeStyle = '#120c16';
  c.strokeText(String(left), 2, 2);
  c.fillStyle = color;
  c.fillText(String(left), 2, 2);
  c.restore();
}

const PICKAXE_SIZE = 24;
// рукоять уходит вправо вниз от начала координат, бьёт левым остриём
export function drawPickaxe(c: Canvas, pixel: number) {
  const image = sprite('pickaxe', PICKAXE_SIZE, PICKAXE_SIZE, p => {
    for (const [shift, color] of [
      [0, '#c98a4a'],
      [1, '#8a5a2f'],
    ] as const)
      p.line(9 + shift, 8, 20 + shift, 19, color);
    p.arc(13, 14, 12, 180, 285, 3, RAMPS.steel[1]);
    p.arc(13, 14, 12, 190, 275, 1.2, RAMPS.steel[0]);
    p.oval(8.5, 7.5, 2, 2, RAMPS.steel[3]);
  });
  c.imageSmoothingEnabled = false;
  c.drawImage(image, 0, 0, PICKAXE_SIZE * pixel, PICKAXE_SIZE * pixel);
}

export function drawPickaxes(c: Canvas, count: number) {
  const x = SIZE.width - 44;
  c.save();
  c.globalAlpha = count ? 1 : 0.35;
  c.translate(x - 4, SIZE.height - 64);
  drawPickaxe(c, 1.5);
  c.translate(4 - x, 64 - SIZE.height);
  c.font = `12px ${DISPLAY_FONT}`;
  c.textAlign = 'center';
  c.fillStyle = '#f2ecff';
  c.fillText(`F ×${count}`, x + 14, SIZE.height - 16);
  c.restore();
}
