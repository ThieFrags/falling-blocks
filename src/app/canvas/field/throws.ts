/** летящие предметы, метки, клякса и темнота */
import type { BossItem } from '../../../domain/types';
import { BOSS_THROW, PARRY } from '../../../domain/config/modes/boss-fight';
import { SURPRISE_BOX } from '../../../domain/config/modes/boss-phases';
import { boss, game } from '../../../domain/state/state';
import { bossSide, boxCorner, hasCurse, itemCenter } from '../../../domain/rules/boss';
import { topOf } from '../../../domain/engine/board';
import { $ } from '../../common/dom';
import { DISPLAY_FONT } from '../../common/fonts';
import { CELL, boardRect } from './canvas';
import { drawTheft, isTheftShown } from './theft';
import { disc } from '../scenery/scene';
import { drawSpin } from '../items/voxels';
import type { Brush } from '../pixi/brush';
import { paintCanvas } from '../pixi/page-canvas';

const NUMBER_MS = 1000, // сколько цифра урона висит над боссом
  NUMBER_FADE_MS = 300; // и сколько из этого гаснет

// Летящие предметы и цифры урона: отдельный холст поверх всей страницы.
export const bossHand = () => {
  const r = $('bossSprite').getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * 0.6 };
};

export function drawThrows(dt: number) {
  const canvas = $<HTMLCanvasElement>('throws'),
    busy = boss.items.length || boss.numbers.length || isTheftShown();
  canvas.hidden = !busy;
  if (!busy) return;
  if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
  }
  for (const n of boss.numbers) n.t += dt;
  paintCanvas(canvas, drawFlights);
  boss.numbers = boss.numbers.filter(n => n.t < NUMBER_MS - 10);
}

function drawFlights(c: Brush) {
  const r = boardRect(),
    cell = r.width / 10,
    hand = bossHand();
  drawTheft(c, hand);
  for (const item of boss.items) {
    const x = r.left + (itemCenter(item) + 0.5) * cell,
      y = r.top + (item.y + 0.5) * cell;
    let px = x,
      py = y,
      size = cell * 2.7;
    if (item.phase === 'toss') {
      // дуга из руки босса, предмет растёт по пути
      const k = item.t / BOSS_THROW.tossMs;
      px = hand.x + (x - hand.x) * k;
      py = hand.y + (y - hand.y) * k - Math.sin(k * Math.PI) * cell * 3;
      size *= 0.6 + 0.4 * k;
    } else if (item.phase === 'back') {
      // в босса или мимо, в пустую сторону
      const k = Math.min(1, item.t / BOSS_THROW.returnMs),
        tx = item.hits ? hand.x : r.left + r.width / 2 + item.side! * r.width * 0.75;
      px = x + (tx - x) * k;
      py = y + (hand.y - 20 - y) * k;
      size *= 1 - 0.4 * k;
      c.fillStyle = '#fff6d8';
      for (let i = 1; i < 6; i++)
        c.fillRect(px + (x - px) * 0.09 * i - 3, py + (y - py) * 0.09 * i - 3, 7 - i, 7 - i);
    }
    drawSpin(c, item.kind, px, py, Math.round(size), item.turn);
  }
  for (const n of boss.numbers) {
    c.globalAlpha = Math.min(1, (NUMBER_MS - n.t) / NUMBER_FADE_MS);
    c.font = `700 30px ${DISPLAY_FONT}`;
    c.textAlign = 'center';
    c.lineWidth = 6;
    c.strokeStyle = '#000c';
    c.strokeText(n.text, hand.x + n.dx, hand.y - n.t * 0.04);
    c.fillStyle = n.color;
    c.fillText(n.text, hand.x + n.dx, hand.y - n.t * 0.04);
    c.globalAlpha = 1;
  }
}

// где приземлится предмет: подсвеченный столбец и место удара
export function drawThreats(c: Brush) {
  if (boss.items.length) drawParryLine(c);
  for (const item of boss.items) {
    if (item.phase === 'back') continue;
    drawParryHint(c, item);
    const pulse = 0.12 + 0.1 * Math.abs(Math.sin(performance.now() / 160));
    for (let i = 0; i < item.wide; i++) {
      const x = item.col + i,
        floor = topOf(x) - 1;
      c.fillStyle = `rgba(255,80,70,${pulse})`;
      c.fillRect(x * CELL, 0, CELL, (floor + 1) * CELL);
      c.strokeStyle = '#ff5046';
      c.lineWidth = 3;
      c.strokeRect(x * CELL + 3, floor * CELL + 3, CELL - 6, CELL - 6);
    }
  }
}

// зелёная кромка показывает, какой стороной отбивать, а стрелка куда полетит предмет.
// Босс по центру: кромка со всех сторон, потому что годится любая
export function drawParryHint(c: Brush, item: BossItem) {
  if (item.phase !== 'fall') return;
  c.globalAlpha = item.y >= PARRY.firstRow ? 1 : 0.35;
  drawParryMark(c, (itemCenter(item) + 0.5) * CELL, (item.y + 0.5) * CELL, bossSide(), CELL);
  c.globalAlpha = 1;
}

export function drawParryMark(c: Brush, x: number, y: number, side: number, cell: number) {
  const R = cell * 1.35;
  c.fillStyle = '#6dff7c';
  if (side === 0) c.fillRect(x - cell * 0.8, y + R, cell * 1.6, 5);
  for (const edge of side === 0 ? [-1, 1] : [-side])
    c.fillRect(x + edge * R - 2, y - cell * 0.8, 5, cell * 1.6);
  for (let i = 0; i < 4; i++)
    if (side === 0) c.fillRect(x - 2 - i * 3, y - R - 4 + i * 3, 5 + i * 6, 3);
    else c.fillRect(x + side * (R + 6 - i * 3) - 2, y - 2 - i * 3, 3, 5 + i * 6);
}

// выше этой черты предметы пролетают сквозь фигуру
export function drawParryLine(c: Brush) {
  c.strokeStyle = '#6dff7c70';
  c.lineWidth = 2;
  c.setLineDash([5, 7]);
  c.beginPath();
  c.moveTo(0, PARRY.firstRow * CELL);
  c.lineTo(300, PARRY.firstRow * CELL);
  c.stroke();
  c.setLineDash([]);
}

// клякса и темнота поверх поля
export function drawCurses(c: Brush) {
  const p = game.piece,
    now = performance.now();
  if (hasCurse('lamp')) {
    const [left, top] = boxCorner(p), // у закрытой коробки свет не выдаёт, что внутри
      x = (p.isBoxed ? left + SURPRISE_BOX.width / 2 : p.x + p.m[0].length / 2) * CELL,
      y = (p.isBoxed ? top + SURPRISE_BOX.height / 2 : p.y + p.m.length / 2) * CELL,
      fade = Math.min(1, boss.curses.lamp! / 500),
      g = c.createRadialGradient(x, y, 55, x, y, 120 + 8 * Math.sin(now / 130));
    g.addColorStop(0, 'rgba(4,3,8,0)');
    g.addColorStop(1, `rgba(4,3,8,${0.97 * fade})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 300, 600);
  }
  if (hasCurse('ink')) {
    c.globalAlpha = Math.min(1, boss.curses.ink! / 700) * 0.97;
    c.fillStyle = '#15102e';
    for (const [x, y, r] of [
      [150, 400, 88],
      [70, 440, 52],
      [235, 430, 56],
      [110, 320, 46],
      [200, 330, 42],
      [40, 370, 20],
      [270, 350, 18],
    ])
      disc(c, x, y + Math.sin(now / 500 + x) * 3, r);
    for (const x of [90, 150, 215]) c.fillRect(x, 440, 10, 70 + 26 * Math.sin(now / 700 + x));
    c.fillStyle = '#3a2f78';
    c.fillRect(110, 345, 26, 9);
    c.fillRect(104, 354, 9, 20);
    c.globalAlpha = 1;
  }
}
