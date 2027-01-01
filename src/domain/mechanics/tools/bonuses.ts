/** взрывы: динамит, лазер, ярость */
import type { Point } from '../../types';
import { BOARD_COLUMNS, BOARD_ROWS, LAST_ROW } from '../../config/shared/board-size';
import { isColor } from '../../config/shared/piece-shapes';
import { RESOURCE_INCOME } from '../../config/shared/resource-income';
import { SCORE_POINTS } from '../../config/shared/score-points';
import { BOSS_DAMAGE } from '../../config/modes/boss-fight';
import { FURY, FURY_GAIN } from '../../config/modes/rogue-fury';
import { BLAST_REWARD_CELLS } from '../../config/modes/rogue-resource-income';
import { FUSIONS_POWER, UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { stage } from '../../ports/ports';
import { game, run } from '../../state/state';
import { updateLevel } from '../../rules/difficulty';
import { hasFusion } from '../../rules/fusions';
import { dynamiteReach, perkPower } from '../../rules/perks';
import { cellsWhere, removeCells } from '../../engine/board';
import { unstick } from '../../engine/movement';
import { resolve } from '../../engine/resolve';
import { damageBoss } from '../bosses/boss';
import { gainFury, spendFury } from './fury';
import { noteSmash } from '../run/rooms';
import { gainResources } from './stock';

const isOnBoard = (x: number, y: number) => x >= 0 && x < BOARD_COLUMNS && y >= 0 && y < BOARD_ROWS;

// «Трофеи взрыва»: взрыв приносит ресурсы, если сломал достаточно
export const blastReward = (cells: number) =>
  cells >= BLAST_REWARD_CELLS ? perkPower('fuse', UPGRADES_POWER.fuse.resources) : 0;

// gone: сколько блоков сломал динамит, painted: сколько ещё на поле блоков тех же цветов, для «Краскобомбы»
export const tntDamage = (gone: number, painted: number) =>
  (gone * BOSS_DAMAGE.dynamitePerCell +
    (hasFusion('paintBomb') ? painted * FUSIONS_POWER.paintBomb.damagePerBlock : 0)) *
  (1 + perkPower('wick', UPGRADES_POWER.wick.damageShare));

// динамит: взрыв вокруг блока, на который он упал
export function explodeTnt() {
  const area: Point[] = [],
    cy = Math.min(LAST_ROW, game.piece.y + 1); // центр взрыва: блок под динамитом
  const reach = dynamiteReach();
  for (let y = cy - reach; y <= cy + reach; y++)
    for (let x = game.piece.x - reach; x <= game.piece.x + reach; x++) if (isOnBoard(x, y)) area.push([x, y]);
  const broken = area.filter(([x, y]) => game.grid[y][x]);
  stage.play({
    kind: 'dynamite',
    x: game.piece.x,
    y: cy,
    colors: broken.map(([x, y]) => game.grid[y][x]),
  });
  const colors = new Set(broken.map(([x, y]) => game.grid[y][x]).filter(isColor));
  removeCells(broken);
  game.score += broken.length * SCORE_POINTS.dynamitePerCell * game.level;
  damageBoss(tntDamage(broken.length, cellsWhere(c => isColor(c) && colors.has(c)).length));
  gainFury(broken.length * FURY_GAIN.perDynamiteCell);
  noteSmash(broken.length);
  gainResources(0, blastReward(broken.length));
  emit('bonus', 'Сломано блоков: ' + broken.length);
}

// серия верных ответов: после лазерного шоу сгорает нижний ряд
export function laser() {
  stage.play({ kind: 'laser' }, () => {
    if (game.grid[LAST_ROW].some(c => c)) {
      emit(
        'sparks',
        cellsWhere((c, x, y) => c && y === LAST_ROW),
      );
      game.grid.pop();
      game.grid.unshift(Array(BOARD_COLUMNS).fill(null));
      game.score += SCORE_POINTS.laser * game.level;
      game.lines++;
      updateLevel();
      gainResources(RESOURCE_INCOME.perLaser);
      resolve();
      unstick();
    }
  });
}

const FURY_BLAST_SIZE = 2.4; // размер вспышки на экране, на поле не влияет

// В ярости фигура взрывается вместе со всеми клетками вокруг. Гигант сначала ложится: разбить его могут следующие
export const isFuryPiece = () => run.furyLeft > 0 && game.piece.prank !== 'giant';

export function furyBlast() {
  const p = game.piece,
    reach = FURY.reachCells,
    area = new Map<number, Point>();
  p.m.forEach((r, j) =>
    r.forEach((v, i) => {
      if (!v) return;
      for (let b = -reach; b <= reach; b++)
        for (let a = -reach; a <= reach; a++) {
          const x = p.x + i + a,
            y = p.y + j + b;
          if (isOnBoard(x, y)) area.set(y * BOARD_COLUMNS + x, [x, y]);
        }
    }),
  );
  const broken = [...area.values()].filter(([x, y]) => game.grid[y][x]);
  stage.play({ kind: 'burst', x: p.x + p.m[0].length / 2, y: p.y + p.m.length / 2, size: FURY_BLAST_SIZE });
  emit('sparks', broken);
  removeCells(broken);
  game.score += broken.length * SCORE_POINTS.furyPerCell * game.level;
  damageBoss(broken.length * BOSS_DAMAGE.furyPerCell);
  run.smashed += broken.length;
  emit('blast', 1);
  spendFury();
}
