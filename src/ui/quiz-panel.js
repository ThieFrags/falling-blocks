/** окно вопроса */
import { shuffle } from '../core/random';
import { $, el } from '../core/utils';
import { quiz } from '../core/state';
import { pictureOf } from './components';
import { reply } from '../features/quiz';
import { itemIcon, icon } from '../render/icons';
import { ITEMS } from '../data/recipes';
import { submitCraft } from '../features/craft';

export function showQuizPanel() {
  $('quiz').hidden = false;
  $('badge').hidden = true;
  document.activeElement.blur(); // чтобы пробел случайно не выбрал ответ
}

export function hideQuizPanel() {
  $('quiz').hidden = true;
  document.activeElement.blur();
}

export function clearQuizPanel(title) {
  for (const id of ['choices', 'craft', 'question']) $(id).textContent = '';
  $('craft').hidden = true;
  $('qtitle').textContent = title;
}

// подсказка в забеге: убрать n неверных вариантов
// helpers: причмочки, каждая подсвечивает один неверный ответ и встаёт рядом с ним
export function markWrongChoices(helpers) {
  const wrong = shuffle(quiz.options.map((o, i) => (o === quiz.solution ? -1 : i)).filter(i => i >= 0));
  for (const [k, helper] of helpers.slice(0, wrong.length).entries()) {
    const choice = $('choices').children[wrong[k]],
      mark = el('span', 'not-this', 'не это');
    mark.prepend(pictureOf(helper));
    mark.title = helper.name;
    choice.disabled = true;
    choice.classList.add('wrong');
    choice.append(mark);
  }
}

export function addChoice(n, value, content) {
  const b = el('button');
  b.type = 'button';
  b.append(el('kbd', '', n + 1), ...content);
  b.onclick = () => reply(value);
  $('choices').append(b);
}

export function renderQuestion(title, question) {
  clearQuizPanel(title);
  $('question').textContent = question;
  quiz.options.forEach((o, n) => addChoice(n, o, [el('span', '', o)]));
}

// сетка 3×3 только для просмотра; клетка '?' это спрятанный ингредиент
export function recipeGrid(cells, cls = '') {
  const grid = el('div', 'grid ' + cls);
  for (const k of cells) {
    const slot = el('div', 'slot');
    if (k === '?') {
      slot.classList.add('lost');
      slot.textContent = '?';
    } else if (k) slot.append(itemIcon(k));
    grid.append(slot);
  }
  return grid;
}

export function renderCraftQuestion() {
  const { name, pic, color, mode } = quiz.craft;
  clearQuizPanel(mode === 'missing' ? 'Чего не хватает?' : 'Скрафти!');
  $('question').append(icon(pic, color), el('span', '', name));
  $('craft').hidden = false;
  if (mode === 'missing') renderMissingItem();
  else renderCraftTable();
}

export function renderMissingItem() {
  const { cells, gone, choices } = quiz.craft;
  $('craft').append(recipeGrid(cells.map(k => (k === gone ? '?' : k))));
  choices.forEach((k, n) => addChoice(n, ITEMS[k][0], [itemIcon(k), el('span', '', ITEMS[k][0])]));
}

// полный крафт: выбери предмет и расставь по клеткам
export function renderCraftTable() {
  const craft = quiz.craft,
    grid = el('div', 'grid'),
    bar = el('div', 'bar'),
    hint = el('div', 'hint', 'Выбери предмет и клетки');
  craft.placed.forEach((_, i) => {
    const slot = el('button', 'slot');
    slot.type = 'button';
    slot.setAttribute('aria-label', 'Клетка ' + (i + 1));
    const put = k => {
      craft.placed[i] = k;
      slot.textContent = '';
      if (k) slot.append(itemIcon(k));
    };
    slot.onclick = () => put(craft.placed[i] === craft.selected ? null : craft.selected);
    slot.oncontextmenu = e => {
      e.preventDefault();
      put(null);
    };
    grid.append(slot);
  });
  craft.items.forEach((k, n) => {
    const b = el('button', 'slot');
    b.type = 'button';
    b.title = ITEMS[k][0];
    b.setAttribute('aria-label', ITEMS[k][0]);
    b.append(itemIcon(k), el('i', '', n + 1));
    b.onclick = () => {
      craft.selected = k;
      hint.textContent = ITEMS[k][0];
      for (const x of bar.children) x.setAttribute('aria-pressed', x === b);
    };
    bar.append(b);
  });
  const go = el('button', 'btn primary small', 'Скрафтить (Enter)');
  go.type = 'button';
  go.onclick = submitCraft;
  $('craft').append(grid, bar, hint, go);
}

export const pickCraftItem = n => $('craft').querySelectorAll('.bar button')[n]?.click();
