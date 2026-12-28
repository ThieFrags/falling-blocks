/** ряды и цветные взрывы */
import { emit } from '../events/events';
import { stage } from '../ports/ports';
import { game } from '../state/state';
import { updateLevel } from '../rules/difficulty';
import { clusterSize, hasRelic, perk } from '../rules/perks';
import { cellsWhere, clusters, commonColor, removeCells, withNeighbours } from './board';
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
  // кристалл держит ряд: в первый раз он только трескается
  const cracked = rows.filter(y => game.grid[y].includes('hard')),
    bombs = rows.reduce((n, y) => n + game.grid[y].filter(c => c === 'bomb').length, 0);
  for (const y of cracked) game.grid[y] = game.grid[y].map(c => (c === 'hard' ? 'crack' : null));
  game.grid = game.grid.filter((_, y) => !rows.includes(y) || cracked.includes(y));
  while (game.grid.length < 20) game.grid.unshift(Array(10).fill(null));
  const heavy = rows.length > 1 ? 1 + 0.3 * perk('heavy') : 1;
  game.cleared += rows.length;
  game.score += Math.round([0, 100, 300, 500, 800][Math.min(rows.length, 4)] * game.level * heavy);
  game.lines += rows.length;
  updateLevel();
  hooks.rowsCleared(rows.length, bombs, heavy);
  if (targets.size && hasRelic('twins')) targets.add(commonColor([]));
  targets.forEach(color => {
    const hitList = cellsWhere(c => c === color);
    if (!hitList.length) return;
    emit('sparks', hitList);
    removeCells(hitList);
    game.score += hitList.length * 20 * game.level;
    hooks.rainbowBurned(hitList.length);
    emit('bonus', 'Радуга! Убрано блоков: ' + hitList.length);
  });
  if (targets.size) stage.play({ kind: 'rainbow' });
}

// ряды и цветные взрывы, пока идёт цепная реакция
export function resolve() {
  for (let chain = 1, step = 0; step < 30; step++) {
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
    const paint = 1 + 0.4 * perk('paint');
    game.cleared++;
    game.blasted = true;
    game.score += Math.round(list.length * 20 * game.level * chain * paint);
    hooks.clusterBurned(list.length, chain, paint);
    emit('bonus', 'Цветной взрыв' + (chain > 1 ? ' ×' + chain : '') + '! −' + list.length);
    chain++;
  }
}
