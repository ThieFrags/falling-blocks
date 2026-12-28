/** общие детали: картинка, строка, переключатели */
import { el } from '../common/dom';
import { icon } from '../canvas/icons';
import { paintItem } from '../canvas/voxels';

// Для экранов, которые ещё не на React. Те же детали компонентами лежат в ui/common, менять в обоих местах.

// картинка карточки, предмета или реликвии: { icon } из content/icons или { spin } из canvas/models
export function pictureOf({ icon: name, color = 'l', spin }) {
  if (name) return icon(name, color);
  const canvas = el('canvas', 'px');
  paintItem(canvas, spin);
  return canvas;
}

// строка «картинка, название, описание»
export function infoRow(picture, name, text, cls = '') {
  const row = el('div', 'info-row ' + cls),
    words = el('div');
  words.append(el('b', '', name), el('span', '', text));
  row.append(picture, words);
  return row;
}

// ряд переключателей: options это пары [ключ, подпись]
export function chipRow(box, name, options, value, onPick) {
  box.classList.add('chip-row');
  for (const [key, label] of options) {
    const item = el('label'),
      radio = el('input');
    radio.type = 'radio';
    radio.name = name;
    radio.value = key;
    radio.id = name + '-' + key;
    radio.checked = value === key;
    radio.onchange = () => onPick(key);
    item.append(radio, el('span', '', label));
    box.append(item);
  }
}

// ступеньки уровня: сколько из max уже есть
export function levelPips(level, max) {
  const pips = el('span', 'pips');
  for (let k = 0; k < max; k++) pips.append(el('i', k < level ? 'on' : ''));
  return pips;
}
