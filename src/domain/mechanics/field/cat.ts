/** кот */
import type { Cat, Point } from '../../types';
import { random } from '../../common/random';
import {
  BOARD_COLUMNS,
  BOARD_ROWS,
  LAST_COLUMN,
  LAST_ROW,
  MIDDLE_COLUMN,
} from '../../config/shared/board-size';
import { CAT_MEAL, CAT_MISCHIEF, CAT_WALK } from '../../config/modes/rogue-cat';
import { RELICS_POWER, UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { fishEvery } from '../../content/cards';
import { emit } from '../../events/events';
import { cat, game, run, tools } from '../../state/state';
import { isFrozen } from '../../rules/frozen';
import { isBossRush } from '../../rules/mode';
import { chargeCount, hasCat, hasRelic, perk, perkPower } from '../../rules/perks';
import { cellsWhere, dropCell, topOf } from '../../engine/board';
import { unstick } from '../../engine/movement';
import { resolve } from '../../engine/resolve';
import { damageBoss } from '../bosses/boss';

// Кот гуляет по верхушкам и иногда скидывает блок.
export function resetCat() {
  Object.assign(cat, {
    x: MIDDLE_COLUMN,
    dir: 1,
    mood: 'walk',
    moodLeft: CAT_WALK.firstWalkMs,
    step: 0,
    mischief: CAT_MISCHIEF.firstMs,
    fish: 0,
    linesAt: 0,
  });
}

export const catY = () => topOf(cat.x) - 1;

export function tickCat(dt: number) {
  cat.moodLeft -= dt;
  cat.mischief -= dt;
  if (cat.mood === 'eat') {
    if (cat.moodLeft <= 0) setCatMood('sit', CAT_MEAL.sitMs);
    return;
  }
  if (cat.mischief <= 0) {
    cat.mischief = random(CAT_MISCHIEF.minPauseMs, CAT_MISCHIEF.maxPauseMs);
    if (!hasRelic('gourmet')) knockBlock();
  }
  if (cat.moodLeft <= 0)
    setCatMood(cat.mood === 'walk' ? 'sit' : 'walk', random(CAT_WALK.minMoodMs, CAT_WALK.maxMoodMs));
  if (cat.mood !== 'walk') return;
  cat.step -= dt;
  if (cat.step > 0) return;
  cat.step = CAT_WALK.stepMs;
  const next = cat.x + cat.dir;
  // через высокие стенки не лезет, разворачивается
  if (next < 0 || next > LAST_COLUMN || Math.abs(topOf(next) - topOf(cat.x)) > CAT_WALK.maxClimbCells)
    cat.dir *= -1;
  else cat.x = next;
}

export function setCatMood(mood: Cat['mood'], ms: number) {
  cat.mood = mood;
  cat.moodLeft = ms;
}

// спихнуть верхний блок под лапами на соседний столбец пониже
export function knockBlock() {
  const y = topOf(cat.x),
    side = [cat.dir, -cat.dir].find(d => cat.x + d >= 0 && cat.x + d < BOARD_COLUMNS && topOf(cat.x + d) > y);
  if (y > LAST_ROW || !side) return;
  const block = game.grid[y][cat.x];
  game.grid[y][cat.x] = null;
  dropCell(cat.x + side, block);
  setCatMood('sit', CAT_MISCHIEF.sitMs);
  emit('sound', 'hiss');
  emit('bonus', 'Кот скинул блок!');
  resolve();
  unstick();
}

// клетки, которые мешают сильнее всего: под ними больше пустот, мусор в первую очередь
export function annoyingBlocks(n: number) {
  return cellsWhere(c => c)
    .map(([x, y]) => {
      let holes = 0;
      for (let k = y + 1; k < BOARD_ROWS; k++) if (!game.grid[k][x]) holes++;
      const near = y < LAST_ROW && !game.grid[y + 1][x] ? CAT_MEAL.emptyBelowScore : 0;
      return {
        x,
        y,
        score:
          holes +
          near +
          (game.grid[y][x] === 'junk' && holes ? CAT_MEAL.junkScore : 0) +
          (BOARD_ROWS - y) * CAT_MEAL.heightScore,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map(({ x, y }): Point => [x, y]);
}

export function feedCat() {
  const rush = isBossRush();
  if ((!run.active && !rush) || game.state !== 'play' || isFrozen()) return;
  if (!rush && !hasCat()) {
    emit('bonus', 'Кота пока нет');
    return;
  }
  if (rush ? !chargeCount('cat') : !cat.fish) {
    emit('bonus', rush ? 'Нет зарядов' : 'Рыбы нет');
    return;
  }
  const eaten = annoyingBlocks(hasRelic('gourmet') ? RELICS_POWER.gourmet.blocks : CAT_MEAL.blocks);
  if (!eaten.length) {
    emit('bonus', 'Коту нечего есть');
    return;
  }
  if (rush) tools.charges.cat = chargeCount('cat') - 1;
  else cat.fish--;
  cat.x = eaten[0][0];
  setCatMood('eat', CAT_MEAL.eatMs);
  emit('sparks', eaten);
  eaten.forEach(([x, y]) => (game.grid[y][x] = null));
  damageBoss(eaten.length * perkPower('claws', UPGRADES_POWER.claws.damagePerBlock));
  emit('sound', 'purr');
  emit('bonus', 'Ням! Кот съел блоков: ' + eaten.length);
  resolve();
  unstick();
}

// рыба выпадает за ряды
export function catchFish() {
  const every = fishEvery(perk('fishing'));
  while (game.lines - cat.linesAt >= every) {
    cat.linesAt += every;
    cat.fish++;
  }
}
