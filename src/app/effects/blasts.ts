/** взрывы на поле: что разлетается от рядов и блоков. Только на видеокарте, холсту это дорого */
import type { Point } from '../../domain/types';
import { game } from '../../domain/state/state';
import { random, reducedMotion } from '../common/dom';
import { hexOf } from '../canvas/field/block';
import { CELL } from '../canvas/field/canvas';
import { type Blast, fx } from '../canvas/field/fx';
import { graphics } from '../canvas/pixi/page-canvas';

const MAX_BLASTS = 900; // за один ход может взорваться полполя
const FALL = 0.0011;
const SHARDS_PER_ROW_CELL = 5,
  SHARDS_PER_CELL = 3,
  CELLS_PER_PUFF = 3,
  BIG_BLAST_CELLS = 4; // с такой группы расходится кольцо
const WAVE_ROWS = 4; // за четыре ряда по полю идёт волна
const WAVE_MS = 700,
  BAND_MS = 420,
  RING_MS = 520;

function add(blast: Blast) {
  if (fx.blasts.length < MAX_BLASTS) fx.blasts.push(blast);
}

function addShards([x, y]: Point, count: number, speed: number) {
  const color = hexOf(game.grid[y]?.[x] || '');
  for (let i = 0; i < count; i++) {
    const life = random(500, 1050);
    add({
      kind: 'shard',
      px: (x + random(0.1, 0.9)) * CELL,
      py: (y + random(0.1, 0.9)) * CELL,
      vx: random(-0.28, 0.28) * speed,
      vy: random(-0.5, -0.05) * speed,
      turn: random(0, 6),
      spin: random(-0.012, 0.012),
      r: random(5, 12),
      life,
      max: life,
      color,
    });
  }
}

function addPuff(px: number, py: number) {
  const life = random(600, 1100);
  add({
    kind: 'puff',
    px: px + random(-12, 12),
    py: py + random(-8, 8),
    vx: random(-0.02, 0.02),
    vy: random(-0.06, -0.02),
    r: random(26, 44),
    life,
    max: life,
  });
}

// power: на сколько единиц поля сдвигаются блоки на гребне
export function addWave(px: number, py: number, power: number) {
  if (!graphics.isOnGpu || reducedMotion()) return;
  add({ kind: 'wave', px, py, reach: 620, power, life: WAVE_MS, max: WAVE_MS });
}

// клетки ещё на поле: по ним узнаём цвет осколков
export function blastRows(rows: number[]) {
  if (!graphics.isOnGpu) return;
  const isBig = rows.length >= WAVE_ROWS;
  for (const y of rows) {
    const py = (y + 0.5) * CELL;
    add({ kind: 'band', px: 0, py, life: BAND_MS, max: BAND_MS, color: isBig ? '#ffd873' : '#fff6e0' });
    if (reducedMotion()) continue;
    for (let x = 0; x < 10; x++) addShards([x, y], SHARDS_PER_ROW_CELL, isBig ? 1.5 : 1.1);
    for (const px of [40, 150, 260]) addPuff(px, py);
  }
  if (isBig) addWave(150, ((rows[0] + rows[rows.length - 1] + 1) / 2) * CELL, 13);
}

export function blastCells(cells: Point[]) {
  if (!graphics.isOnGpu || !cells.length || reducedMotion()) return;
  cells.forEach((cell, i) => {
    addShards(cell, SHARDS_PER_CELL, 0.9);
    if (i % CELLS_PER_PUFF === 0) addPuff((cell[0] + 0.5) * CELL, (cell[1] + 0.5) * CELL);
  });
  if (cells.length < BIG_BLAST_CELLS) return;
  const middle = (at: 0 | 1) => (cells.reduce((sum, cell) => sum + cell[at], 0) / cells.length + 0.5) * CELL;
  add({
    kind: 'ring',
    px: middle(0),
    py: middle(1),
    reach: Math.min(190, 50 + cells.length * 9),
    life: RING_MS,
    max: RING_MS,
    color: '#ffc46b',
  });
}

export function tickBlasts(dt: number) {
  for (const blast of fx.blasts) {
    blast.life -= dt;
    if (blast.kind !== 'shard' && blast.kind !== 'puff') continue;
    blast.px += blast.vx * dt;
    blast.py += blast.vy * dt;
    if (blast.kind === 'puff') continue;
    blast.vy += FALL * dt;
    blast.turn += blast.spin * dt;
  }
  fx.blasts = fx.blasts.filter(({ life }) => life > 0);
}
