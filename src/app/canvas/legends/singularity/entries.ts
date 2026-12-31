/** Сингулярность: кромка вокруг поля. Откуда летит фигура, следующие входы, заряд, окно спасения */
import type { Point } from '../../../../domain/types';
import { type Direction, quarterOf } from '../../../../domain/arena/direction';
import { flyerCells } from '../../../../domain/arena/flight';
import { SINGULARITY } from '../../../../domain/config/modes/legend-singularity';
import type {
  Quarter,
  SingularityBattle,
} from '../../../../domain/mechanics/legends/singularity/singularity-state';
import { portion, progressOf, pulse } from '../motion';
import { CELL, DANGER, ENTRY, MARGIN, MINT } from './looks';
import type { Scene } from './scene';
import type { Brush } from '../../pixi/brush';

type Canvas = Brush;
const FIELD = SINGULARITY.field.width * CELL;
const HALF = FIELD / 2;

// Рисуем так, будто вход сверху: x от середины края, y внутрь поля
function atSide(c: Canvas, dir: Direction, draw: () => void) {
  c.save();
  c.translate(HALF, HALF);
  c.rotate((quarterOf(dir) * Math.PI) / 2);
  c.translate(0, -HALF);
  draw();
  c.restore();
}
// место поперёк полёта в этих же осях
const acrossOf = (dir: Direction, [x, y]: Point) =>
  ({ down: x, left: y, up: FIELD - x, right: FIELD - y })[dir] - HALF;

// уголок остриём внутрь поля
function chevron(c: Canvas, x: number, y: number, half: number, thick: number) {
  const back = y - half * 0.8;
  c.beginPath();
  c.moveTo(x - half, back);
  c.lineTo(x, y);
  c.lineTo(x + half, back);
  c.lineTo(x + half, back - thick);
  c.lineTo(x, y - thick);
  c.lineTo(x - half, back - thick);
  c.fill();
}

export function drawEntries(c: Canvas, scene: Scene, battle: SingularityBattle) {
  const { time } = scene.motions,
    { flyer, queue, rescue, status } = battle;
  c.strokeStyle = '#ffffff26';
  c.lineWidth = 2;
  c.strokeRect(-1, -1, FIELD + 2, FIELD + 2);
  if (status !== 'play') return;
  if (rescue) drawRescue(c, time, battle);
  if (flyer) {
    const across = flyerCells(flyer).map(([x, y]) =>
        acrossOf(flyer.dir, [(x + 0.5) * CELL, (y + 0.5) * CELL]),
      ),
      from = Math.min(...across) - CELL / 2,
      to = Math.max(...across) + CELL / 2;
    atSide(c, flyer.dir, () => {
      c.fillStyle = ENTRY;
      c.fillRect(from, -5, to - from, 4);
      for (let i = 0; i < 2; i++) {
        c.globalAlpha = 0.45 + 0.55 * pulse((time / 900 + 1 - i * 0.3) % 1);
        chevron(c, (from + to) / 2, -10 - i * 11, 13, 6);
      }
    });
  }
  // следующие входы: чем дальше ход, тем бледнее; точки говорят, какой он по счёту
  queue.next.slice(rescue ? 1 : 0, SINGULARITY.knownEntries).forEach(({ dir, isDirHidden }, i) => {
    if (isDirHidden) return;
    atSide(c, dir, () => {
      const x = 112 - HALF + i * 44;
      c.globalAlpha = 0.75 - i * 0.18;
      c.fillStyle = ENTRY;
      chevron(c, x, -9, 8, 5);
      for (let dot = 0; dot <= i; dot++) c.fillRect(x - i * 4 + dot * 8 - 2, -31, 4, 4);
    });
  });
  drawCharge(c, scene, battle);
}

// занятый край мигает, полоса показывает, сколько осталось на решение, мятные уголки: куда можно
function drawRescue(c: Canvas, time: number, { rescue, queue }: SingularityBattle) {
  const share = Math.min(1, Math.max(0, rescue!.left / SINGULARITY.ms.rescue));
  atSide(c, queue.next[0].dir, () => {
    c.fillStyle = DANGER;
    c.globalAlpha = 0.55 + 0.2 * Math.sin(time / 90);
    c.fillRect(-HALF, -8, FIELD, 6);
    c.globalAlpha = 1;
    c.fillRect(-HALF * share, -16, FIELD * share, 6);
  });
  for (const dir of rescue!.dirs)
    atSide(c, dir, () => {
      c.fillStyle = MINT;
      for (let i = 0; i < 3; i++) {
        c.globalAlpha = 0.35 + 0.65 * pulse((time / 600 + 1 - i * 0.25) % 1);
        chevron(c, 0, -4 - i * 11, 20, 7);
      }
    });
}

// Заряд поворота входа: три деления, а когда он готов, стрелки в обе стороны
function drawCharge(c: Canvas, { motions }: Scene, { marks, charge }: SingularityBattle) {
  const grow = 1 + 0.35 * pulse(progressOf(motions, 'mark') ?? 1);
  c.save();
  c.translate(FIELD - 46, FIELD + 21);
  c.scale(grow, grow);
  for (let i = 0; i < SINGULARITY.charge.marks; i++) {
    const isLit = charge > 0 || i < marks;
    c.fillStyle = isLit ? MINT : '#ffffff30';
    c.fillRect(-19 + i * 14, -5, 10, 10);
    c.fillStyle = isLit ? '#ffffff' : '#ffffff20';
    c.fillRect(-19 + i * 14, -5, 10, 3);
  }
  if (charge) {
    c.fillStyle = MINT;
    c.globalAlpha = 0.65 + 0.35 * Math.sin(motions.time / 220);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(side * 33, 0);
      c.rotate((-side * Math.PI) / 2);
      chevron(c, 0, 4, 7, 5);
      c.restore();
    }
  }
  c.restore();
}

// Поворот входа: полоса света едет по кромке через угол к соседней стороне
export function drawComet(c: Canvas, from: Direction, quarter: Quarter, k: number) {
  const way = portion(k, 0.1, 0.85),
    far = HALF + MARGIN / 2;
  c.save();
  c.translate(HALF, HALF);
  c.fillStyle = MINT;
  for (let i = 0; i < 26; i++) {
    const at = way - i * 0.016;
    if (at < 0) break;
    const side = at < 0.5 ? 0 : 1, // до угла и после него
      size = 16 - i * 0.45;
    c.save();
    c.rotate(((quarterOf(from) + side * quarter) * Math.PI) / 2);
    c.globalAlpha = (1 - i / 26) * (1 - portion(k, 0.85, 1));
    c.fillRect((at - side) * 2 * far * quarter - size / 2, -far - size / 2, size, size);
    c.restore();
  }
  c.restore();
}
