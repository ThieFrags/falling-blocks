/** поле: ряды, группы, фиксация */
import type { Cell, Point } from '../types';
import { game, boss, run, input, rhythm, quiz } from '../core/state';
import { COLORS, isColor } from '../config/rules';
import { rowsFx, cellsFx, dropFx } from '../fx/particles';
import { blast, thud } from '../audio/effects';
import { perk, hasRelic, clusterSize, hasTrophy } from '../features/perks';
import { updateLevel } from '../features/difficulty';
import { gainResources, tntPiece } from '../features/tools';
import { gainFury, furyBlast } from '../features/fury';
import { showBonus } from '../ui/messages';
import { damageBoss, onBossPiece } from '../features/boss';
import { BOSS_DAMAGE } from '../data/bosses';
import { rainbowShow } from '../fx/show-rainbow';
import { shuffle } from '../core/random';
import { achieve } from '../features/achievements';
import { explodeTnt } from '../features/bonuses';
import { rememberMove } from '../features/blueprints';
import { isTspin, scoreMove } from '../features/moves';
import { meltLava, settleSand } from '../features/elements';
import { settlePrank, dressPiece, shrinkGiant } from '../features/pranks';
import { catchFish } from '../features/cat';
import { topRow } from '../features/run';
import { gameOver } from './game';
import { fallStep } from './landing';
import { closeQuiz, rollQuizLock } from '../features/quiz';
import { cutDas } from '../input/autoshift';
import { isRhythm } from '../features/rhythm';
import { makePiece, collides } from './pieces';

// убрать клетки: всё, что было над ними в тех же столбцах, падает вниз
export function removeCells(list: Point[]) {
  const gone = new Set(list.map(([x, y]) => y * 10 + x));
  for (let x = 0; x < 10; x++) {
    const col: Cell[] = [];
    for (let y = 0; y < 20; y++) if (!gone.has(y * 10 + x)) col.push(game.grid[y][x]);
    while (col.length < 20) col.unshift(null);
    col.forEach((v, y) => (game.grid[y][x] = v));
  }
}

// группы соседних клеток одного цвета
export function clusters() {
  const seen = new Set<number>(),
    groups: Point[][] = [];
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 10; x++) {
      const color = game.grid[y][x];
      if (!isColor(color) || seen.has(y * 10 + x)) continue;
      const group: Point[] = [],
        stack: Point[] = [[x, y]];
      seen.add(y * 10 + x);
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        group.push([cx, cy]);
        for (const [nx_, ny] of [
          [cx + 1, cy],
          [cx - 1, cy],
          [cx, cy + 1],
          [cx, cy - 1],
        ])
          if (nx_ >= 0 && nx_ < 10 && game.grid[ny]?.[nx_] === color && !seen.has(ny * 10 + nx_)) {
            seen.add(ny * 10 + nx_);
            stack.push([nx_, ny]);
          }
      }
      groups.push(group);
    }
  return groups;
}

export const cellsWhere = (test: (c: Cell, x: number, y: number) => unknown) =>
  game.grid.flatMap((r, y) =>
    r.map((c, x): Point | null => (test(c, x, y) ? [x, y] : null)).filter(cell => cell !== null),
  );

export function commonColor(skip: number[]) {
  const count = (c: string) =>
    game.grid.reduce((s, r, y) => s + (skip.includes(y) ? 0 : r.filter(v => v === c).length), 0);
  return COLORS.reduce((best_, c) => (count(c) > count(best_) ? c : best_), COLORS[0]);
}

export function clearRows(rows: number[]) {
  rowsFx(rows);
  blast(rows.length);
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
  gainResources(rows.length * (3 + perk('pockets')));
  gainFury(rows.length * 9);
  if (bombs) {
    boss.bombLeft = 0;
    showBonus('Бомба рванула в босса!');
  }
  damageBoss(BOSS_DAMAGE.rows[Math.min(rows.length, 4)] * heavy + bombs * BOSS_DAMAGE.bomb);
  if (targets.size && hasRelic('twins')) targets.add(commonColor([]));
  targets.forEach(color => {
    const hitList = cellsWhere(c => c === color);
    if (!hitList.length) return;
    cellsFx(hitList);
    removeCells(hitList);
    game.score += hitList.length * 20 * game.level;
    damageBoss(hitList.length * BOSS_DAMAGE.rainbow);
    showBonus('Радуга! Убрано блоков: ' + hitList.length);
  });
  if (targets.size) rainbowShow();
}

// клетки вместе со всеми занятыми соседями
export function withNeighbours(list: Point[]) {
  const near = new Set(
    list.flatMap(([x, y]) =>
      [
        [x, y],
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ].map(([a, b]) => a + ',' + b),
    ),
  );
  return cellsWhere((c, x, y) => c && near.has(x + ',' + y));
}

// мусорный ряд с дырками
export function junkRow() {
  const holes = shuffle([...Array(10).keys()]).slice(0, 1 + perk('holey'));
  return Array.from({ length: 10 }, (_, x) => (holes.includes(x) ? null : 'junk'));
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
    if (chain === 2) achieve('chain');
    if (hasRelic('spread')) list = withNeighbours(list);
    cellsFx(list);
    removeCells(list);
    blast(2);
    const paint = 1 + 0.4 * perk('paint');
    game.cleared++;
    game.blasted = true;
    game.score += Math.round(list.length * 20 * game.level * chain * paint);
    damageBoss(list.length * BOSS_DAMAGE.cluster * paint);
    gainResources(3 + 2 * perk('fuse'));
    gainFury(list.length * 1.6);
    run.smashed += list.length;
    showBonus('Цветной взрыв' + (chain > 1 ? ' ×' + chain : '') + '! −' + list.length);
    chain++;
  }
}

export function lockPiece() {
  game.fallTime = 0;
  game.cleared = 0;
  game.blasted = false;
  if (game.piece.tnt) {
    explodeTnt();
    resolve();
    spawnPiece();
    return;
  }
  rememberMove();
  const spin = isTspin();
  const placed: Point[] = []; // куда легли клетки
  let above = false,
    target = '';
  // радужная клетка запоминает цвет блока, на который упала
  game.piece.m.forEach((r, j) =>
    r.forEach((v, i) => {
      if (v !== 2) return;
      for (let k = game.piece.y + j + 1; k < 20; k++) {
        const c = game.grid[k]?.[game.piece.x + i];
        if (c) {
          if (isColor(c)) target = c;
          break;
        }
      }
    }),
  );
  game.piece.m.forEach((r, j) =>
    r.forEach((v, i) => {
      if (!v) return;
      if (game.piece.y + j < 0) above = true;
      else {
        game.grid[game.piece.y + j][game.piece.x + i] = v === 2 ? 'rb' + target : game.piece.c;
        placed.push([game.piece.x + i, game.piece.y + j]);
      }
    }),
  );
  if (run.furyLeft > 0) furyBlast();
  else if (game.piece.el === 'lava') meltLava();
  settleSand();
  settlePrank(placed);
  resolve();
  scoreMove(spin, game.cleared);
  growAcorn();
  if (run.active) catchFish();
  if (above && topRow() < 1) gameOver();
  if (game.state !== 'over') spawnPiece(); // в забеге сердце могло спасти: дальше новая фигура
}

// шаг вниз, а на опоре сразу фиксация: так падает фигура в ритме
export function stepDown() {
  if (fallStep()) return true;
  lockPiece();
  return false;
}

export function spawnPiece() {
  if (game.state === 'quiz') closeQuiz(); // фигура упала, пока решали
  game.pieces++;
  onBossPiece();
  game.canHold = true;
  cutDas();
  if (isRhythm()) {
    // в ритме удержание на новую фигуру не переходит
    input.dirs = [];
    input.soft = false;
    rhythm.lockAt = null;
  }
  game.piece = game.queue.shift()!;
  while (game.queue.length < 5) game.queue.push(makePiece());
  // квадрат не крутится, на нём замок не бросаем
  quiz.locked = quiz.enabled && game.pieces > 3 && game.piece.t !== 1 && rollQuizLock();
  game.lastSpin = false;
  dressPiece();
  if (game.piece.prank === 'giant' && collides(game.piece.m, game.piece.x, game.piece.y)) shrinkGiant();
  // трофей Вольта: каждая двенадцатая фигура превращается в динамит
  if (hasTrophy('robot') && game.pieces % 12 === 0) {
    game.queue.unshift(game.piece);
    game.piece = tntPiece(4, 0);
  }
  if (collides(game.piece.m, game.piece.x, game.piece.y)) gameOver();
}

// уронить фигуру до упора и закрепить
export function slamPiece(pointsPerCell = 0) {
  const from = game.piece.y;
  while (!collides(game.piece.m, game.piece.x, game.piece.y + 1)) game.piece.y++;
  if (game.piece.y > from) game.lastSpin = false;
  if (game.piece.y - from >= 8) smashJunk();
  game.score += (game.piece.y - from) * pointsPerCell; // до фиксации: она может закончить игру
  dropFx(game.piece.m, game.piece.x, from, game.piece.y);
  thud();
  lockPiece();
}

// трофей Кристаллыча: сброс с высоты ломает мусор прямо под фигурой
export function smashJunk() {
  if (!hasTrophy('golem') || game.piece.tnt) return;
  const p = game.piece,
    cells = p.m
      .flatMap((r, j) => r.map((v, i): Point | null => (v ? [p.x + i, p.y + j + 1] : null)))
      .filter(cell => cell !== null)
      .filter(cell => game.grid[cell[1]]?.[cell[0]] === 'junk');
  cellsFx(cells);
  cells.forEach(([x, y]) => (game.grid[y][x] = null));
}

// трофей Баобабыча: ресурсы за каждые 8 рядов
export function growAcorn() {
  if (!hasTrophy('tree')) return;
  run.acornAt ??= game.lines;
  while (game.lines - run.acornAt >= 8) {
    run.acornAt += 8;
    gainResources(4);
  }
}
