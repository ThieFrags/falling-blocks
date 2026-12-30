/** вторая фаза босса на поле: корень, щупальце и каменная волна */
import { ROOTS, TENTACLE } from '../../../domain/config/modes/boss-phases';
import { BOARD_ROWS } from '../../../domain/config/shared/board-size';
import { boss, game } from '../../../domain/state/state';
import { topOf } from '../../../domain/engine/board';
import { reducedMotion } from '../../common/dom';
import { CELL } from './canvas';
import { drawBoxOpening } from './surprise-box';
import { fx } from './fx';

const FIELD_H = BOARD_ROWS * CELL;
const GRAB_MS = 420, // щупальце падает сверху до блоков
  STONE_MS = 650, // волна по окаменевшей фигуре
  SEGMENT = 6; // высота одного кольца щупальца

export function drawBossPhase(c: CanvasRenderingContext2D) {
  drawBoxOpening(c);
  drawRoot(c);
  drawTentacle(c);
  drawStoneWave(c);
}

const GROW_MS = 320; // новая клетка корня вылезает снизу

function drawRoot(c: CanvasRenderingContext2D) {
  const { root } = boss;
  if (!root) return;
  const x = root.col * CELL,
    calm = reducedMotion(),
    now = performance.now();
  const soon = root.cells < ROOTS.maxCells && root.left < ROOTS.warningMs;
  if (soon) drawSoil(c, x, root.left);
  // столбец приподнимается рывком: светлая волна от дна вверх
  const k = (now - fx.rootAt) / GROW_MS;
  if (k < 1 && !calm) {
    const top = topOf(root.col) * CELL,
      y = FIELD_H - (FIELD_H - top) * k;
    c.fillStyle = `rgba(190,240,130,${0.55 * (1 - k)})`;
    c.fillRect(x, y, CELL, FIELD_H - y);
  }
  // листья на стороне поля
  const inside = root.col === 0 ? 1 : -1;
  game.grid.forEach((r, row) => {
    if (r[root.col] !== 'root') return;
    const sway = calm ? 0 : Math.sin(now / 340 + row * 1.7) * 2,
      edge = x + (inside > 0 ? CELL - 7 : 1) + sway,
      y = row * CELL + 6 + (row % 2) * 9;
    c.fillStyle = '#3f8f35';
    c.fillRect(edge, y, 9, 6);
    c.fillStyle = '#7fd35a';
    c.fillRect(edge + 1.5, y, 5, 3);
  });
}

// перед каждой клеткой внизу столбца дрожит земля
function drawSoil(c: CanvasRenderingContext2D, x: number, left: number) {
  const blink = Math.floor(left / 160) % 2;
  c.fillStyle = blink ? '#7fd35a55' : '#7fd35a22';
  c.fillRect(x, FIELD_H - CELL, CELL, CELL);
  if (reducedMotion()) return;
  c.fillStyle = '#b07a45';
  for (let i = 0; i < 5; i++) {
    const k = (1 - left / ROOTS.warningMs + i * 0.23) % 1;
    c.fillRect(x + 3 + i * 6, FIELD_H - 4 - Math.sin(k * Math.PI) * 24, 4, 4);
  }
}

function drawTentacle(c: CanvasRenderingContext2D) {
  const { grab } = boss;
  if (!grab) return;
  const x = grab.col * CELL,
    floor = Math.max(1, topOf(grab.col)) * CELL; // дотягивается до верхнего блока столбца
  if (grab.stage === 'warn') {
    drawWarning(c, x, floor, grab.left);
    return;
  }
  const reach =
    grab.stage === 'hold'
      ? Math.min(1, (TENTACLE.holdMs - grab.left) / GRAB_MS)
      : grab.left / TENTACLE.leaveMs;
  c.fillStyle = '#ff5fa822';
  c.fillRect(x, 0, CELL, FIELD_H);
  drawArm(c, x + CELL / 2, floor * reach);
  if (grab.stage !== 'hold') return;
  // сколько ещё держит: полоска тает
  c.fillStyle = '#0008';
  c.fillRect(x + 3, 4, CELL - 6, 5);
  c.fillStyle = '#ffd23f';
  c.fillRect(x + 3, 4, (CELL - 6) * (grab.left / TENTACLE.holdMs), 5);
}

// столбец мигает всё чаще, сверху высовывается кончик, снизу идут пузыри
function drawWarning(c: CanvasRenderingContext2D, x: number, floor: number, left: number) {
  const done = 1 - left / TENTACLE.warningMs,
    blink = Math.sin((left / 1000) * (5 + 9 * done)) > 0;
  c.fillStyle = blink ? '#ff5fa84d' : '#ff5fa826';
  c.fillRect(x, 0, CELL, FIELD_H);
  c.strokeStyle = '#ff5fa8';
  c.lineWidth = 2;
  c.strokeRect(x + 2, 2, CELL - 4, FIELD_H - 4);
  drawArm(c, x + CELL / 2, 20 + 50 * done);
  if (reducedMotion()) return;
  c.fillStyle = '#c8f0ff';
  for (let i = 0; i < 6; i++) {
    const k = (left / 900 + i * 0.37) % 1; // left убывает: пузыри всплывают
    c.fillRect(x + 5 + ((i * 11) % 20), floor * k, 4, 4);
  }
}

// рука сверху вниз: книзу тоньше, извивается, с присосками
function drawArm(c: CanvasRenderingContext2D, middle: number, length: number) {
  const now = reducedMotion() ? 0 : performance.now() / 260;
  for (let y = 0; y < length; y += SEGMENT) {
    const left = length - y,
      half = Math.min(11, 3 + left / 9), // к кончику сужается
      sway = Math.sin(now + y / 34) * 3,
      x = middle + sway;
    c.fillStyle = '#8f2350';
    c.fillRect(x - half - 1.5, y, half * 2 + 3, SEGMENT);
    c.fillStyle = Math.floor(y / SEGMENT) % 2 ? '#e8598c' : '#f0719f';
    c.fillRect(x - half, y, half * 2, SEGMENT);
    c.fillStyle = '#ffffff40';
    c.fillRect(x - half, y, 2.5, SEGMENT);
    if (Math.floor(y / SEGMENT) % 3 || half < 6) continue;
    c.fillStyle = '#ffd3e2';
    c.fillRect(x + 1, y, 6, 5);
    c.fillStyle = '#b13a69';
    c.fillRect(x + 3, y + 1.5, 2, 2);
  }
}

// камень расходится по фигуре от нижних клеток к верхним
function drawStoneWave(c: CanvasRenderingContext2D) {
  if (!fx.stone) return;
  const { cells, start } = fx.stone,
    t = performance.now() - start;
  if (t > STONE_MS) {
    fx.stone = null;
    return;
  }
  const low = Math.max(...cells.map(([, y]) => y));
  for (const [x, y] of cells) {
    const k = (t - (low - y) * 90) / 260;
    if (k < 0 || k > 1) continue;
    c.fillStyle = `rgba(255,246,216,${0.9 * (1 - k)})`;
    c.fillRect(x * CELL, y * CELL, CELL, CELL);
    c.strokeStyle = `rgba(160,150,190,${1 - k})`;
    c.lineWidth = 3;
    c.strokeRect(x * CELL - 6 * k, y * CELL - 6 * k, CELL + 12 * k, CELL + 12 * k);
  }
}
