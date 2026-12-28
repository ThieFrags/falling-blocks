/** плашки поверх поля */
import { $, stopAnimations } from '../render/dom';
import { recipeGrid } from './quiz-panel';

// короткая плашка о бонусе посреди поля
export function showBonus(text) {
  const p = $('pop');
  p.textContent = text;
  stopAnimations(p);
  p.animate(
    [
      { opacity: 0, transform: 'scale(.7)' },
      { opacity: 1, transform: 'scale(1)', offset: 0.12 },
      { opacity: 1, offset: 0.8 },
      { opacity: 0 },
    ],
    { duration: 1900 },
  );
}

// красная плашка с верным ответом; cells: правильный рецепт, если это был крафт
export function showMistake(text, cells) {
  const toast = $('toast');
  toast.textContent = text;
  if (cells) toast.append(recipeGrid(cells, 'mini'));
  stopAnimations(toast);
  toast.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], {
    duration: cells ? 4500 : 2800,
  });
}

export function clearMessages() {
  for (const id of ['toast', 'pop', 'judge']) stopAnimations($(id));
  $('judge').textContent = '';
}

export function showAimHint() {
  $('aim').hidden = false;
}

export function hideAimHint() {
  $('aim').hidden = true;
}
