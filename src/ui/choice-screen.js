/** карточки и двери */
import { game, input, run, audio } from '../core/state';
import { $, resources, el } from '../core/utils';
import { canReroll, rerollPrice } from '../features/run';
import { buildIcons, renderRunPanel } from './run-panel';
import { pictureOf, levelPips } from './components';
import { stockTotal, payAny } from '../features/shop';
import { renderInventory } from './hotbar';
import { tone } from '../audio/synth';

// Выбор карточки, реликвии или двери поверх игры.
// options: { icon | spin, name, kind, text, note, level, max, rare, pick }
/** @type {import('../types').Choice | null} */
export let choice = null;

/** @param {import('../types').Choice} next */
export function openChoice(next) {
  choice = next;
  game.state = 'choice';
  input.dirs = [];
  input.soft = false;
  $('choiceScreen').hidden = false;
  renderChoice();
  clickSound();
}

export function hideChoice() {
  choice = null;
  $('choiceScreen').hidden = true;
  document.activeElement.blur();
}

export function renderChoice() {
  $('choiceTitle').textContent = choice.title;
  $('choiceText').textContent = choice.text;
  $('choiceCards').dataset.count = choice.options.length;
  $('choiceCards').replaceChildren(...choice.options.map(choiceCard));
  $('choiceReroll').hidden = !choice.reroll;
  $('choiceReroll').disabled = !canReroll();
  $('choiceReroll').textContent = run.freeRolls
    ? 'Сменить бесплатно'
    : `Сменить за ${resources(rerollPrice())}`;
  $('choiceSkip').hidden = !choice.skip;
  $('choiceSkip').textContent = choice.skipText || 'Пропустить';
  $('choiceBuild').replaceChildren(...buildIcons());
}

export function choiceCard(o, i) {
  const card = el('button', 'card' + (o.rare ? ' rare' : ''));
  card.type = 'button';
  card.append(
    pictureOf(o),
    el('span', 'card-kind', o.kind),
    el('strong', '', o.name),
    el('span', 'card-text', o.text),
  );
  if (o.note) card.append(el('span', 'card-note', o.note));
  if (o.max > 1) card.append(levelPips(o.level, o.max));
  if (o.price) {
    card.append(el('span', 'price', resources(o.price)));
    card.disabled = !affordable(o);
  }
  card.append(el('kbd', '', i + 1));
  card.onclick = () => pickChoice(i);
  return card;
}

export const affordable = o => !o.price || stockTotal() >= o.price;

export function pickChoice(i) {
  const option = choice?.options[i];
  if (!option || !affordable(option)) return;
  choice = null; // двойное нажатие не выберет вторую
  hideChoice();
  clickSound(true);
  game.state = 'play';
  option.pick();
  renderRunPanel();
  renderInventory();
}

export function rerollChoice() {
  if (!choice?.reroll || !canReroll()) return;
  payAny(rerollPrice());
  run.freeRolls = Math.max(0, run.freeRolls - 1);
  choice.options = choice.reroll();
  renderChoice();
  clickSound();
}

export function skipChoice() {
  if (!choice?.skip) return;
  const next = choice.skip;
  hideChoice();
  game.state = 'play';
  next();
}

export function clickSound(good) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  tone(t, 600, 'square', 0.2, 0.06, 0, audio.sfxBus);
  if (good) tone(t + 0.07, 900, 'square', 0.2, 0.12, 0, audio.sfxBus);
}

export function initChoiceScreen() {
  $('choiceReroll').onclick = rerollChoice;
  $('choiceSkip').onclick = skipChoice;
}
