/** вопросы-рецепты */
import { drawQuestion, answerRight, answerWrong } from './quiz';
import { shuffle, randomInt } from '../core/utils';
import { ITEMS } from '../data/recipes';
import { quiz, game, run } from '../core/state';
import { answerTrivia } from './run';

// сетка 3×3 из записи рецепта: 'PP/.S' → девять клеток
export const toCells = shape => {
  const r = shape.split('/');
  return Array.from({ length: 9 }, (_, i) => {
    const ch = r[(i / 3) | 0]?.[i % 3];
    return ch && ch !== '.' ? ch : null;
  });
};

// рецепт можно сдвинуть и отразить по горизонтали
export function trim(cells, mirror) {
  const pts = [];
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

export const matches = (cells, shape) => [false, true].some(m => trim(cells) === trim(toCells(shape), m));

// mode: missing (угадать спрятанный ингредиент) или full (собрать рецепт целиком)
export function makeCraftQuestion() {
  const [name, shape, pic, color] = drawQuestion(),
    cells = toCells(shape),
    need = [...new Set(cells.filter(Boolean))],
    others = shuffle(Object.keys(ITEMS).filter(k => !need.includes(k)));
  // с одним материалом «чего не хватает» слишком очевидно: только полный крафт
  const mode = need.length > 1 && Math.random() < 0.6 ? 'missing' : 'full';
  quiz.craft = { name, shape, pic, color, cells, mode };
  if (mode === 'missing') {
    const gone = need[randomInt(0, need.length - 1)];
    const wrong = shuffle(Object.keys(ITEMS).filter(k => k !== gone)).slice(0, 3);
    quiz.craft.gone = gone;
    quiz.craft.choices = shuffle([gone, ...wrong]);
    quiz.solution = ITEMS[gone][0];
    quiz.options = quiz.craft.choices.map(k => ITEMS[k][0]);
  } else {
    quiz.craft.placed = Array(9).fill(null);
    quiz.craft.items = shuffle([...need, ...others.slice(0, Math.max(2, 5 - need.length))]);
    quiz.craft.selected = null;
  }
}

export function submitCraft() {
  if (game.state !== 'quiz' || !quiz.craft?.placed) return;
  if (!quiz.craft.placed.some(Boolean)) return; // пустую сетку не считаем ошибкой
  const right = matches(quiz.craft.placed, quiz.craft.shape);
  if (run.trivia) answerTrivia(right);
  else if (right) answerRight();
  else answerWrong();
}
