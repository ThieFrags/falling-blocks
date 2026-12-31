/** взрывы на поле: осколки, вспышки рядов, волна и огонь вокруг фигуры в ярости. Рисование */
import { game, run } from '../../../domain/state/state';
import { isFuryPiece } from '../../../domain/mechanics/tools/bonuses';
import { reducedMotion } from '../../common/dom';
import type { Brush } from '../pixi/brush';
import { CELL } from './canvas';
import { type Blast, fx } from './fx';
import { spotSprite } from './particles';

const FIELD_WIDTH = 300;
const WAVE_WIDTH = 60; // толщина гребня, в единицах поля
const SMOKE = '46,40,48',
  FIRE = '255,120,30',
  EMBER = '255,214,110';

// остаток от 1 до 0 и пройденная доля от 0 до 1
const parts = ({ life, max }: Blast) => [life / max, 1 - life / max];

// Всё это под падающей фигурой: игрок всегда видит, чем управляет
export function drawBlasts(c: Brush) {
  if (!fx.blasts.length) return;
  c.save();
  for (const blast of fx.blasts) {
    const [left, k] = parts(blast);
    if (blast.kind === 'puff') {
      const r = blast.r * (0.5 + k);
      c.globalAlpha = 0.42 * left * Math.min(1, k * 8);
      c.drawImage(spotSprite(SMOKE), blast.px - r, blast.py - r, r * 2, r * 2);
    } else if (blast.kind === 'shard') {
      c.save();
      c.globalAlpha = Math.min(1, left * 2.2);
      c.translate(blast.px, blast.py);
      c.rotate(blast.turn);
      c.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(blast.turn * 1.7))); // кувыркается
      c.fillStyle = blast.color;
      c.fillRect(-blast.r / 2, -blast.r / 2, blast.r, blast.r);
      c.fillStyle = '#ffffff70';
      c.fillRect(-blast.r / 2, -blast.r / 2, blast.r, blast.r / 4);
      c.restore();
    }
  }
  c.globalCompositeOperation = 'lighter';
  for (const blast of fx.blasts) {
    const [left, k] = parts(blast);
    if (blast.kind === 'band') {
      // вспышка разбегается от середины ряда и сжимается в нитку
      const width = FIELD_WIDTH * (1 - (1 - Math.min(1, k * 3)) ** 3),
        height = 2 + (CELL - 2) * left ** 3;
      c.globalAlpha = 0.85 * left;
      c.fillStyle = blast.color;
      c.fillRect((FIELD_WIDTH - width) / 2, blast.py - height / 2, width, height);
    } else if (blast.kind === 'ring') {
      c.globalAlpha = 0.8 * left;
      c.strokeStyle = blast.color;
      c.lineWidth = 1 + 9 * left;
      c.beginPath();
      c.arc(blast.px, blast.py, Math.max(1, blast.reach * (1 - left ** 3)), 0, Math.PI * 2);
      c.stroke();
    }
  }
  c.restore();
}

// Куда волны сдвигают точку поля, null: волн нет. Координаты в единицах поля.
// Считается для каждого угла каждого блока, поэтому волны отобраны заранее
export function fieldWave(): ((x: number, y: number) => [number, number]) | null {
  const waves = fx.blasts.flatMap(blast => {
    if (blast.kind !== 'wave') return [];
    const [left, k] = parts(blast);
    return { px: blast.px, py: blast.py, crest: blast.reach * k, power: blast.power * left };
  });
  if (!waves.length) return null;
  return (x, y) => {
    let [dx, dy] = [0, 0];
    for (const { px, py, crest, power } of waves) {
      const [fromX, fromY] = [x - px, y - py],
        far = Math.sqrt(fromX * fromX + fromY * fromY) || 1,
        off = (far - crest) / WAVE_WIDTH;
      if (off > 3 || off < -3) continue; // гребень далеко
      const push = (power * Math.exp(-off * off)) / far;
      dx += fromX * push;
      dy += fromY * push;
    }
    return [dx, dy];
  };
}

// пока идёт ярость, фигура горит: пламя видно вокруг неё, а сама она как обычно
export function drawFuryHalo(c: Brush) {
  if (run.furyLeft <= 0 || !isFuryPiece()) return;
  const { m, x, y } = game.piece,
    time = performance.now() / 1000,
    isCalm = reducedMotion();
  c.save();
  c.globalCompositeOperation = 'lighter';
  m.forEach((row, j) =>
    row.forEach((cell, i) => {
      if (!cell || y + j < 0) return;
      const [px, py] = [(x + i + 0.5) * CELL, (y + j + 0.5) * CELL],
        seed = i * 2.7 + j * 1.3;
      c.globalAlpha = isCalm ? 0.4 : 0.42 + 0.12 * Math.sin(time * 11 + seed);
      c.drawImage(spotSprite(FIRE), px - 40, py - 40, 80, 80);
      if (isCalm) return;
      // языки поднимаются по очереди
      for (let n = 0; n < 4; n++) {
        const up = (time * 1.9 + n / 4 + seed) % 1,
          r = 17 * (1 - up) + 3,
          sway = Math.sin(time * 9 + n * 2 + seed) * 8;
        c.globalAlpha = 0.75 * (1 - up) * Math.min(1, up * 6);
        c.drawImage(
          spotSprite(up < 0.4 ? EMBER : FIRE),
          px + sway - r,
          py - 10 - up * 38 - r,
          r * 2,
          r * 2.4,
        );
      }
    }),
  );
  c.restore();
}
