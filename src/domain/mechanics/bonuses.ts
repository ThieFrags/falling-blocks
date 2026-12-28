/** взрывы: динамит, лазер, ярость */
import type { Point } from '../types';
import { BOSS_DAMAGE } from '../content/bosses';
import { emit } from '../events/events';
import { stage } from '../ports/ports';
import { game, run } from '../state/state';
import { updateLevel } from '../rules/difficulty';
import { hasRelic, perk } from '../rules/perks';
import { cellsWhere, removeCells } from '../engine/board';
import { unstick } from '../engine/movement';
import { resolve } from '../engine/resolve';
import { damageBoss } from './boss';
import { gainFury } from './fury';
import { noteSmash } from './rooms';
import { gainResources } from './stock';

// динамит: взрыв 3×3 вокруг блока, на который он упал
export function explodeTnt() {
  const area: Point[] = [],
    cy = Math.min(19, game.piece.y + 1); // центр взрыва: блок под динамитом
  const reach = hasRelic('shrapnel') ? 2 : 1;
  for (let y = cy - reach; y <= cy + reach; y++)
    for (let x = game.piece.x - reach; x <= game.piece.x + reach; x++)
      if (x >= 0 && x < 10 && y >= 0 && y < 20) area.push([x, y]);
  const broken = area.filter(([x, y]) => game.grid[y][x]);
  stage.play({
    kind: 'dynamite',
    x: game.piece.x,
    y: cy,
    colors: broken.map(([x, y]) => game.grid[y][x]),
  });
  removeCells(broken);
  game.score += broken.length * 10 * game.level;
  damageBoss(broken.length * BOSS_DAMAGE.dynamite);
  gainFury(broken.length * 2);
  noteSmash(broken.length);
  gainResources(2 * perk('fuse'));
  emit('bonus', 'Сломано блоков: ' + broken.length);
}

// серия из 5 ответов: после лазерного шоу сгорает нижний ряд
export function laser() {
  stage.play({ kind: 'laser' }, () => {
    if (game.grid[19].some(c => c)) {
      emit(
        'sparks',
        cellsWhere((c, x, y) => c && y === 19),
      );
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
  });
}

// в ярости фигура взрывается вместе со всеми клетками вокруг
export function furyBlast() {
  const p = game.piece,
    area = new Map<number, Point>();
  p.m.forEach((r, j) =>
    r.forEach((v, i) => {
      if (!v) return;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const x = p.x + i + a,
            y = p.y + j + b;
          if (x >= 0 && x < 10 && y >= 0 && y < 20) area.set(y * 10 + x, [x, y]);
        }
    }),
  );
  const broken = [...area.values()].filter(([x, y]) => game.grid[y][x]);
  stage.play({ kind: 'burst', x: p.x + p.m[0].length / 2, y: p.y + p.m.length / 2, size: 2.4 });
  emit('sparks', broken);
  removeCells(broken);
  game.score += broken.length * 10 * game.level;
  damageBoss(broken.length * 1.5);
  run.smashed += broken.length;
  emit('blast', 1);
}
