/** предметы крафтера */
import type { Point, ToolKey } from '../../types';
import { clamp, seconds } from '../../common/utils';
import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  LAST_COLUMN,
  LAST_ROW,
  MIDDLE_COLUMN,
} from '../../config/shared/board-size';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { stage } from '../../ports/ports';
import { boss, game, input, quiz, run, tools } from '../../state/state';
import { isShorted } from '../../rules/boss';
import { isFrozen } from '../../rules/frozen';
import { isBossRush } from '../../rules/mode';
import { bucketHoles, perkPower, pickaxeReach, toolKeys } from '../../rules/perks';
import { isLocked } from '../../rules/quiz';
import { isRhythm } from '../../rules/rhythm';
import { cellsWhere } from '../../engine/board';
import { unstick } from '../../engine/movement';
import { collides, tntPiece, remakePiece } from '../../engine/pieces';
import { resolve } from '../../engine/resolve';
import { applyCart, applyMagnet, applyRewind } from './run-tools';
import { damageBoss } from '../bosses/boss';
import { openQuiz } from '../questions/quiz';
import { onBeat } from '../rhythm';
import { canAfford, payFor } from './stock';

// answered: действие пришло после верного ответа, ритм и замок повторно не проверяем
// at: когда нажали клавишу, для оценки в ритме
export function applyTool(k: ToolKey, answered?: boolean, at?: number) {
  if (game.state === 'aim') {
    if (k === 'pick') cancelAim();
    return;
  }
  if (game.state !== 'play' || game.piece.tnt || (isFrozen() && !answered)) return;
  if (!toolKeys().includes(k)) {
    if (run.active) emit('bonus', 'Такого сувенира пока нет');
    return;
  }
  if (isShorted(k)) {
    emit('bonus', 'Замкнуло! Подожди ещё ' + seconds(boss.shorted[k]!));
    return;
  }
  if (!canAfford(k)) {
    emit('bonus', isBossRush() ? 'Нет зарядов' : 'Не хватает ресурсов');
    return;
  }
  if (isRhythm() && !answered && !onBeat(at)) return;
  input.dirs = [];
  input.soft = false;
  if (k === 'tnt') applyDynamite();
  else if (k === 'pick') startAim();
  else if (k === 'bucket') applyBucket();
  else if (k === 'cart') applyCart();
  else if (k === 'magnet') applyMagnet();
  else applyRewind();
}

export function applyDynamite() {
  // динамит подменяет фигуру: на замке тоже через вопрос
  if (isLocked()) {
    openQuiz('tnt');
    return;
  }
  const at = [
    [clamp(game.piece.x + 1, 0, LAST_COLUMN), Math.max(0, game.piece.y)],
    [MIDDLE_COLUMN, 0],
  ].find(([x, y]) => !collides([[1]], x, y));
  if (!at) return;
  payFor('tnt');
  game.queue.unshift(remakePiece(game.piece)); // текущая фигура вернётся следующей
  game.piece = tntPiece(at[0], at[1]);
  quiz.locked = false;
  game.fallTime = 0;
  emit('bonus', 'Динамит! Наведи и брось');
}

// пустоты под блоками, не занятые текущей фигурой
export function findHoles() {
  const holes: Point[] = [];
  for (let x = 0; x < BOARD_COLUMNS; x++) {
    let covered = false;
    for (let y = 0; y < BOARD_ROWS; y++) {
      if (game.grid[y][x]) covered = true;
      else if (covered && !game.piece.m[y - game.piece.y]?.[x - game.piece.x]) holes.push([x, y]);
    }
  }
  return holes;
}

// вода заполняет самые глубокие пустот. Пока волна идёт, игра продолжается,
// поэтому пустоты ищем в тот момент, когда она накрыла поле
export function applyBucket() {
  if (!findHoles().length) {
    emit('bonus', 'Пустот нет');
    return;
  }
  payFor('bucket');
  stage.play({ kind: 'tsunami' }, () => {
    const poured = findHoles()
      .sort((a, b) => b[1] - a[1])
      .slice(0, bucketHoles());
    poured.forEach(([x, y]) => (game.grid[y][x] = 'water'));
    emit('sparks', poured);
    emit('bonus', 'Вода залила пустот: ' + poured.length);
    damageBoss(poured.length * perkPower('boil', UPGRADES_POWER.boil.damagePerHole));
    resolve();
    unstick();
  });
}

// кирка: игра ждёт, пока игрок выберет область; прицел сразу на ближайшем блоке
export function startAim() {
  if (!game.grid.some(r => r.some(c => c))) {
    emit('bonus', 'Ломать пока нечего');
    return;
  }
  const from = clamp(game.piece.x + 1, 0, LAST_COLUMN);
  const x = [...Array(BOARD_COLUMNS).keys()]
    .sort((a, b) => Math.abs(a - from) - Math.abs(b - from))
    .find(c => game.grid.some(r => r[c]))!; // хотя бы один блок есть, проверили выше
  tools.aim = { x, y: game.grid.findIndex(r => r[x]) };
  game.state = 'aim';
}

export function moveAim(dx: number, dy: number) {
  if (!tools.aim) return;
  tools.aim.x = clamp(tools.aim.x + dx, 0, LAST_COLUMN);
  tools.aim.y = clamp(tools.aim.y + dy, 0, LAST_ROW);
}

export function cancelAim() {
  tools.aim = null;
  game.state = 'play';
}

function pickaxeTargets(x: number, y: number) {
  const reach = pickaxeReach();
  return cellsWhere((c, col, row) => c && Math.abs(col - x) <= reach.x && Math.abs(row - y) <= reach.y);
}

export function confirmAim() {
  if (!tools.aim) return;
  const { x, y } = tools.aim;
  if (!pickaxeTargets(x, y).length) {
    emit('bonus', 'Тут пусто');
    return;
  }
  payFor('pick');
  game.fallTime = 0;
  cancelAim();
  stage.play({ kind: 'pickaxe', x, y }, () => {
    const broken = pickaxeTargets(x, y);
    if (!broken.length) return;
    emit('sparks', broken);
    for (const [col, row] of broken) game.grid[row][col] = null;
    damageBoss(broken.length * perkPower('sharp', UPGRADES_POWER.sharp.damagePerCell));
  });
}
