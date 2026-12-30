/** ряды и цветные взрывы */
import { BOARD_COLUMNS, BOARD_ROWS } from '../config/shared/board-size';
import { SCORE_POINTS } from '../config/shared/score-points';
import { UPGRADES_POWER } from '../config/modes/rogue-upgrades';
import { emit } from '../events/events';
import { stage } from '../ports/ports';
import { game } from '../state/state';
import { updateLevel } from '../rules/difficulty';
import { clusterSize, hasRelic, perkPower } from '../rules/perks';
import { afterRow, cellsWhere, clusters, commonColor, removeCells, withNeighbours } from './board';
import { hooks } from './hooks';

export function clearRows(rows: number[]) {
  emit('rowsCleared', rows);
  // радужные клетки из собранных рядов уносят весь «свой» цвет
  const targets = new Set<string>();
  rows.forEach(y =>
    game.grid[y].forEach(c => {
      if (c?.startsWith('rb')) targets.add(c.slice(2) || commonColor(rows));
    }),
  );
  // кристалл и крем держат ряд: в первый раз остаются они и то, что склеил крем
  const cracked = rows.filter(y => game.grid[y].some(afterRow)),
    bombs = rows.reduce((n, y) => n + game.grid[y].filter(c => c === 'bomb').length, 0);
  for (const y of cracked) game.grid[y] = game.grid[y].map(afterRow);
  game.grid = game.grid.filter((_, y) => !rows.includes(y) || cracked.includes(y));
  while (game.grid.length < BOARD_ROWS) game.grid.unshift(Array(BOARD_COLUMNS).fill(null));
  const heavy = rows.length > 1 ? 1 + perkPower('heavy', UPGRADES_POWER.heavy.powerShare) : 1;
  game.cleared += rows.length;
  const rowPoints = SCORE_POINTS.rows[Math.min(rows.length, SCORE_POINTS.rows.length - 1)];
  game.score += Math.round(rowPoints * game.level * heavy);
  game.lines += rows.length;
  updateLevel();
  hooks.rowsCleared(rows.length, bombs, heavy);
  if (targets.size && hasRelic('twins')) targets.add(commonColor([]));
  targets.forEach(color => {
    const hitList = cellsWhere(c => c === color);
    if (!hitList.length) return;
    emit('sparks', hitList);
    removeCells(hitList);
    game.score += hitList.length * SCORE_POINTS.rainbowPerCell * game.level;
    hooks.rainbowBurned(hitList.length);
    emit('bonus', 'Радуга! Убрано блоков: ' + hitList.length);
  });
  if (targets.size) stage.play({ kind: 'rainbow' });
}

const MAX_STEPS = 30; // защита от бесконечной цепочки

// ряды и цветные взрывы, пока идёт цепная реакция
export function resolve() {
  for (let chain = 1, step = 0; step < MAX_STEPS; step++) {
    const full = game.grid.map((r, y) => (r.every(c => c) ? y : -1)).filter(y => y >= 0);
    if (full.length) {
      clearRows(full);
      continue;
    }
    let list = clusters()
      .filter(g => g.length >= clusterSize())
      .flat();
    if (!list.length) break;
    if (hasRelic('spread')) list = withNeighbours(list);
    emit('sparks', list);
    removeCells(list);
    emit('blast', 2);
    const paint = 1 + perkPower('paint', UPGRADES_POWER.paint.powerShare);
    game.cleared++;
    game.blasted = true;
    game.score += Math.round(list.length * SCORE_POINTS.colorBlastPerCell * game.level * chain * paint);
    hooks.clusterBurned(list.length, chain, paint);
    emit('bonus', 'Цветной взрыв' + (chain > 1 ? ' ×' + chain : '') + '! −' + list.length);
    chain++;
  }
}
