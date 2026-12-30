/** вторая фаза босса на поле: щупальце и каменная волна */
import { TENTACLE } from '../../../domain/config/modes/boss-phases';
import { BOARD_ROWS } from '../../../domain/config/shared/board-size';
import { boss } from '../../../domain/state/state';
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
  drawTentacle(c);
  drawStoneWave(c);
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
