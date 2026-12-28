/** карточки и двери */
import { resources } from '../../domain/common/utils';
import { choice, run } from '../../domain/state/state';
import {
  affordable,
  canReroll,
  pickChoice,
  rerollChoice,
  rerollPrice,
  skipChoice,
} from '../../domain/mechanics/choice';
import { $, el } from '../common/dom';
import { levelPips, pictureOf } from './components';
import { buildIcons } from './run-panel';

// Выбор карточки, реликвии или двери поверх игры. Что на выбор, лежит в choice.open.
export function showChoice() {
  $('choiceScreen').hidden = false;
  renderChoice();
}

export function hideChoice() {
  $('choiceScreen').hidden = true;
  document.activeElement.blur();
}

export function renderChoice() {
  const { open } = choice;
  $('choiceTitle').textContent = open.title;
  $('choiceText').textContent = open.text;
  $('choiceCards').dataset.count = open.options.length;
  $('choiceCards').replaceChildren(...open.options.map(choiceCard));
  $('choiceReroll').hidden = !open.reroll;
  $('choiceReroll').disabled = !canReroll();
  $('choiceReroll').textContent = run.freeRolls
    ? 'Сменить бесплатно'
    : `Сменить за ${resources(rerollPrice())}`;
  $('choiceSkip').hidden = !open.skip;
  $('choiceSkip').textContent = open.skipText || 'Пропустить';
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

export function initChoiceScreen() {
  $('choiceReroll').onclick = rerollChoice;
  $('choiceSkip').onclick = skipChoice;
}
