/** кнопка в меню и окно патчноута */
import { PATCHES, PATCH_TAGS } from '../../domain/content/patches';
import { load, save } from '../../domain/ports/saves';
import { $, el } from '../common/dom';

// Патчноут: кнопка слева сверху в меню и окно со всеми обновлениями. Тексты лежат в content/patches.
export const isPatchSeen = () => load('patch-seen') === PATCHES[0].version;

export function renderPatchButton() {
  const { version, title, short } = PATCHES[0],
    head = el('span', 'patch-head'),
    list = el('ul');
  head.append(el('b', '', 'Патч ' + version), el('span', '', title));
  if (!isPatchSeen()) head.append(el('em', '', 'новое'));
  for (const line of short || []) list.append(el('li', '', line));
  $('patchOpen').replaceChildren(head, list);
}

export function patchEntry(patch, open) {
  const box = el('details', 'patch'),
    head = el('summary');
  box.open = open;
  head.append(el('b', '', patch.version), el('span', '', patch.title));
  if (patch.date) head.append(el('time', '', patch.date));
  box.append(head);
  for (const [tag, lines] of Object.entries(patch.changes)) {
    const list = el('ul');
    for (const line of lines) list.append(el('li', '', line));
    box.append(el('h3', 'tag-' + tag, PATCH_TAGS[tag]), list);
  }
  return box;
}

export function openPatchNotes() {
  $('patchList').replaceChildren(...PATCHES.map((patch, i) => patchEntry(patch, i === 0)));
  save('patch-seen', PATCHES[0].version);
  renderPatchButton();
  $('patchNotes').showModal();
  $('patchNotes').scrollTop = 0;
}

export function initPatchNotes() {
  renderPatchButton();
  $('patchOpen').onclick = openPatchNotes;
  $('patchClose').onclick = () => $('patchNotes').close();
  $('patchNotes').addEventListener('close', () => document.activeElement.blur());
}
