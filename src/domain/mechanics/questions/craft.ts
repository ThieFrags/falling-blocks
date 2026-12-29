/** вопросы-рецепты */
import type { CraftCell, IconKey, IngredientKey, Question, Recipe } from '../../types';
import { dice, randomInt, shuffle } from '../../common/random';
import { keys } from '../../common/utils';
import { CRAFT_QUESTION } from '../../config/modes/quiz-questions';
import { ITEMS } from '../../content/recipes';
import { quiz } from '../../state/state';

const GRID_SIDE = 3; // сетка верстака 3×3

// сетка 3×3 из записи рецепта: 'PP/.S' → девять клеток
export const toCells = (shape: string): CraftCell[] => {
  const r = shape.split('/');
  return Array.from({ length: GRID_SIDE * GRID_SIDE }, (_, i) => {
    const ch = r[Math.floor(i / GRID_SIDE)]?.[i % GRID_SIDE];
    return ch && ch !== '.' ? (ch as IngredientKey) : null;
  });
};

// рецепт можно сдвинуть и отразить по горизонтали
export function trim(cells: CraftCell[], mirror?: boolean) {
  const pts: [x: number, y: number, item: IngredientKey][] = [];
  cells.forEach((v, i) => {
    if (v) {
      const column = i % GRID_SIDE;
      pts.push([mirror ? GRID_SIDE - 1 - column : column, Math.floor(i / GRID_SIDE), v]);
    }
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

// полный крафт: n это номер предмета под сеткой
export function selectCraftItem(n: number) {
  const { craft } = quiz;
  if (craft?.mode === 'full' && craft.items[n]) craft.selected = craft.items[n];
}

// выбранный предмет ложится в клетку, а такой же с неё снимается
export function placeCraftItem(cell: number) {
  const { craft } = quiz;
  if (craft?.mode !== 'full') return;
  craft.placed[cell] = craft.placed[cell] === craft.selected ? null : craft.selected;
}

export function clearCraftCell(cell: number) {
  const { craft } = quiz;
  if (craft?.mode === 'full') craft.placed[cell] = null;
}

// mode: missing (угадать спрятанный ингредиент) или full (собрать рецепт целиком)
export function makeCraftQuestion([name, shape, pic, color]: Recipe | Question) {
  const cells = toCells(shape),
    need = [...new Set(cells.filter(k => k !== null))],
    others = shuffle(keys(ITEMS).filter(k => !need.includes(k)));
  // с одним материалом «чего не хватает» слишком очевидно: только полный крафт
  const mode = need.length > 1 && dice() < CRAFT_QUESTION.missingChance ? 'missing' : 'full';
  const recipe = { name, shape, pic: pic as IconKey, color, cells };
  if (mode === 'missing') {
    const gone = need[randomInt(0, need.length - 1)];
    const wrong = shuffle(keys(ITEMS).filter(k => k !== gone)).slice(0, CRAFT_QUESTION.wrongOptions);
    const choices = shuffle([gone, ...wrong]);
    quiz.craft = { ...recipe, mode, gone, choices };
    quiz.solution = ITEMS[gone][0];
    quiz.options = choices.map(k => ITEMS[k][0]);
  } else {
    const extra = Math.max(CRAFT_QUESTION.minExtraItems, CRAFT_QUESTION.items - need.length);
    quiz.craft = {
      ...recipe,
      mode,
      placed: Array(GRID_SIDE * GRID_SIDE).fill(null),
      items: shuffle([...need, ...others.slice(0, extra)]),
      selected: null,
    };
  }
}
