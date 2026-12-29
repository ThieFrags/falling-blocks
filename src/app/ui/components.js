/** общие детали: картинка, строка */
import { el } from '../common/dom';
import { icon } from '../canvas/icons';
import { paintItem } from '../canvas/voxels';

// Для панелей, которые ещё не на React. Те же детали компонентами лежат в ui/common, менять в обоих местах.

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
