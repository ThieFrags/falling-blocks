/** вопросы-рецепты */
import type { CraftCell, IconKey, IngredientKey } from '../types';
import { keys } from '../core/utils';
import { drawQuestion, answerRight, answerWrong } from './quiz';
import { dice, randomInt, shuffle } from '../core/random';
import { ITEMS } from '../data/recipes';
import { quiz, game, run } from '../core/state';
import { answerTrivia } from './run';

// сетка 3×3 из записи рецепта: 'PP/.S' → девять клеток
export const toCells = (shape: string): CraftCell[] => {
  const r = shape.split('/');
  return Array.from({ length: 9 }, (_, i) => {
    const ch = r[(i / 3) | 0]?.[i % 3];
    return ch && ch !== '.' ? (ch as IngredientKey) : null;
  });
};

// рецепт можно сдвинуть и отразить по горизонтали
export function trim(cells: CraftCell[], mirror?: boolean) {
  const pts: [x: number, y: number, item: IngredientKey][] = [];
  cells.forEach((v, i) => {
    if (v) pts.push([mirror ? 2 - (i % 3) : i % 3, (i / 3) | 0, v]);
  });
  if (!pts.length) return '';
  const mx = Math.min(...pts.map(p => p[0])),
    my = Math.min(...pts.map(p => p[1]));
  return pts
    .map(([x, y, v]) => `${y - my}${x - mx}${v}`)
    .sort()
    .join();
}

export const matches = (cells: CraftCell[], shape: string) =>
  [false, true].some(m => trim(cells) === trim(toCells(shape), m));

// mode: missing (угадать спрятанный ингредиент) или full (собрать рецепт целиком)
export function makeCraftQuestion() {
  const [name, shape, pic, color] = drawQuestion(),
    cells = toCells(shape),
    need = [...new Set(cells.filter(k => k !== null))],
    others = shuffle(keys(ITEMS).filter(k => !need.includes(k)));
  // с одним материалом «чего не хватает» слишком очевидно: только полный крафт
  const mode = need.length > 1 && dice() < 0.6 ? 'missing' : 'full';
  const recipe = { name, shape, pic: pic as IconKey, color, cells };
  if (mode === 'missing') {
    const gone = need[randomInt(0, need.length - 1)];
    const wrong = shuffle(keys(ITEMS).filter(k => k !== gone)).slice(0, 3);
    const choices = shuffle([gone, ...wrong]);
    quiz.craft = { ...recipe, mode, gone, choices };
    quiz.solution = ITEMS[gone][0];
    quiz.options = choices.map(k => ITEMS[k][0]);
  } else {
    quiz.craft = {
      ...recipe,
      mode,
      placed: Array(9).fill(null),
      items: shuffle([...need, ...others.slice(0, Math.max(2, 5 - need.length))]),
      selected: null,
    };
  }
}

export function submitCraft() {
  if (game.state !== 'quiz' || quiz.craft?.mode !== 'full') return;
  if (!quiz.craft.placed.some(Boolean)) return; // пустую сетку не считаем ошибкой
  const right = matches(quiz.craft.placed, quiz.craft.shape);
  if (run.trivia) answerTrivia(right);
  else if (right) answerRight();
  else answerWrong();
}
