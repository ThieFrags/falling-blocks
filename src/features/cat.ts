/** кот */
import type { Cat, Point } from '../types';
import { cat, run, game, audio } from '../core/state';
import { topOf } from './boss';
import { random } from '../core/random';
import { hasRelic, perk } from './perks';
import { dropCell } from './boss-effects';
import { showBonus } from '../ui/messages';
import { resolve, cellsWhere } from '../engine/board';
import { unstick } from '../engine/pieces';
import { drawGame } from '../render/board';
import { isFrozen } from '../fx/shows';
import { cellsFx } from '../fx/particles';
import { renderInventory } from '../ui/hotbar';
import { tone } from '../audio/synth';

// Кот в стакане (только в забеге): ходит по верхушкам, иногда скидывает блок, за рыбу съедает мешающий.
export function resetCat() {
  Object.assign(cat, {
    x: 4,
    dir: 1,
    mood: 'walk',
    moodLeft: 1500,
    step: 0,
    mischief: 16000,
    fish: run.active ? 1 : 0,
    linesAt: 0,
  });
}

export const catY = () => topOf(cat.x) - 1;

export function tickCat(dt: number) {
  cat.moodLeft -= dt;
  cat.mischief -= dt;
  if (cat.mood === 'eat') {
    if (cat.moodLeft <= 0) setCatMood('sit', 1500);
    return;
  }
  if (cat.mischief <= 0) {
    cat.mischief = random(15000, 24000);
    if (!hasRelic('gourmet')) knockBlock();
  }
  if (cat.moodLeft <= 0) setCatMood(cat.mood === 'walk' ? 'sit' : 'walk', random(1800, 4200));
  if (cat.mood !== 'walk') return;
  cat.step -= dt;
  if (cat.step > 0) return;
  cat.step = 520;
  const next = cat.x + cat.dir;
  // через высокие стенки не лезет, разворачивается
  if (next < 0 || next > 9 || Math.abs(topOf(next) - topOf(cat.x)) > 4) cat.dir *= -1;
  else cat.x = next;
}

export function setCatMood(mood: Cat['mood'], ms: number) {
  cat.mood = mood;
  cat.moodLeft = ms;
}

// спихнуть верхний блок под лапами на соседний столбец пониже
export function knockBlock() {
  const y = topOf(cat.x),
    side = [cat.dir, -cat.dir].find(d => cat.x + d >= 0 && cat.x + d < 10 && topOf(cat.x + d) > y);
  if (y > 19 || !side) return;
  const block = game.grid[y][cat.x];
  game.grid[y][cat.x] = null;
  dropCell(cat.x + side, block);
  setCatMood('sit', 1800);
  meow(true);
  showBonus('Кот скинул блок!');
  resolve();
  unstick();
  drawGame();
}

// клетки, которые мешают сильнее всего: под ними больше пустот, мусор в первую очередь
export function annoyingBlocks(n: number) {
  return cellsWhere(c => c)
    .map(([x, y]) => {
      let holes = 0;
      for (let k = y + 1; k < 20; k++) if (!game.grid[k][x]) holes++;
      const near = y < 19 && !game.grid[y + 1][x] ? 3 : 0;
      return {
        x,
        y,
        score: holes + near + (game.grid[y][x] === 'junk' && holes ? 2 : 0) + (20 - y) * 0.05,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map(({ x, y }): Point => [x, y]);
}

export function feedCat() {
  if (!run.active || game.state !== 'play' || isFrozen()) return;
  if (!cat.fish) {
    showBonus('Рыбы нет');
    return;
  }
  const eaten = annoyingBlocks(hasRelic('gourmet') ? 3 : 1);
  if (!eaten.length) {
    showBonus('Коту нечего есть');
    return;
  }
  cat.fish--;
  cat.x = eaten[0][0];
  setCatMood('eat', 1600);
  cellsFx(eaten);
  eaten.forEach(([x, y]) => (game.grid[y][x] = null));
  meow(false);
  showBonus('Ням! Кот съел блоков: ' + eaten.length);
  resolve();
  unstick();
  renderInventory();
  drawGame();
}

// рыба выпадает за ряды
export function catchFish() {
  const every = 5 - perk('fishing');
  while (game.lines - cat.linesAt >= every) {
    cat.linesAt += every;
    cat.fish++;
    renderInventory();
  }
}

export function meow(angry: boolean) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  tone(t, angry ? 520 : 700, 'triangle', 0.5, 0.14, 980, audio.sfxBus);
  tone(t + 0.13, 960, 'triangle', 0.5, 0.3, angry ? 420 : 620, audio.sfxBus);
}
