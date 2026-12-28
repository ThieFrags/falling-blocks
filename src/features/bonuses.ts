/** динамит и лазер */
import type { Point } from '../types';
import { game } from '../core/state';
import { hasRelic, perk } from './perks';
import { dynamiteShow } from '../fx/show-dynamite';
import { removeCells, cellsWhere, resolve } from '../engine/board';
import { damageBoss } from './boss';
import { BOSS_DAMAGE } from '../data/bosses';
import { gainFury } from './fury';
import { noteSmash } from './run';
import { gainResources } from './tools';
import { showBonus } from '../ui/messages';
import { laserShow } from '../fx/show-laser';
import { cellsFx } from '../fx/particles';
import { updateLevel } from './difficulty';
import { unstick } from '../engine/pieces';
import { drawGame } from '../render/board';

// динамит: взрыв 3×3 вокруг блока, на который он упал
export function explodeTnt() {
  const area: Point[] = [],
    cy = Math.min(19, game.piece.y + 1); // центр взрыва: блок под динамитом
  const reach = hasRelic('shrapnel') ? 2 : 1;
  for (let y = cy - reach; y <= cy + reach; y++)
    for (let x = game.piece.x - reach; x <= game.piece.x + reach; x++)
      if (x >= 0 && x < 10 && y >= 0 && y < 20) area.push([x, y]);
  const broken = area.filter(([x, y]) => game.grid[y][x]);
  dynamiteShow(
    game.piece.x,
    cy,
    broken.map(([x, y]) => game.grid[y][x]),
  );
  removeCells(broken);
  game.score += broken.length * 10 * game.level;
  damageBoss(broken.length * BOSS_DAMAGE.dynamite);
  gainFury(broken.length * 2);
  noteSmash(broken.length);
  gainResources(2 * perk('fuse'));
  showBonus('Сломано блоков: ' + broken.length);
}

// серия из 5 ответов: после лазерного шоу сгорает нижний ряд
export function laser() {
  laserShow(() => {
    if (game.grid[19].some(c => c)) {
      cellsFx(cellsWhere((c, x, y) => c && y === 19));
      game.grid.pop();
      game.grid.unshift(Array(10).fill(null));
      game.score += 100 * game.level;
      game.lines++;
      updateLevel();
      gainResources(3);
      damageBoss(BOSS_DAMAGE.laser);
      resolve();
      unstick();
    }
    drawGame();
  });
}
