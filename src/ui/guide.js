/** окно обучения */
import { clamp } from '../common/utils';
import { guide } from '../core/state';
import { save } from '../core/storage';
import { suspendGame } from '../features/match';
import { $, el } from '../render/dom';
import { GUIDE } from './guide-pages';

export function renderGuide() {
  const page = GUIDE[guide.page],
    canvas = $('guideArt'),
    last = guide.page === GUIDE.length - 1;
  $('guideTitle').textContent = page.title;
  $('guideStep').textContent = guide.page + 1 + ' из ' + GUIDE.length;
  canvas.hidden = !page.draw;
  if (page.draw) {
    const c = canvas.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, 280, 100);
    page.draw(c);
  }
  const list = el('ul');
  for (const line of page.text()) list.append(el('li', '', line));
  $('guideBody').replaceChildren(list, ...(page.rows ? page.rows() : []));
  for (const tab of $('guideTabs').children)
    tab.setAttribute('aria-selected', tab.textContent === page.group);
  $('guidePrev').disabled = !guide.page;
  $('guideNext').textContent = last ? 'Понятно' : 'Дальше';
}

export function goToGuidePage(page) {
  guide.page = clamp(page, 0, GUIDE.length - 1);
  renderGuide();
  $('guide').scrollTop = 0;
}

export const turnGuide = d => goToGuidePage(guide.page + d);

export function openGuide() {
  suspendGame();
  guide.page = 0;
  renderGuide();
  $('guide').showModal();
  $('guideNext').focus();
  save('guide', '1');
}

export function initGuide() {
  for (const group of new Set(GUIDE.map(page => page.group))) {
    const tab = el('button', '', group);
    tab.type = 'button';
    tab.role = 'tab';
    tab.onclick = () => goToGuidePage(GUIDE.findIndex(page => page.group === group));
    $('guideTabs').append(tab);
  }
  $('guidePrev').onclick = () => turnGuide(-1);
  $('guideNext').onclick = () => {
    if (guide.page === GUIDE.length - 1) $('guide').close();
    else turnGuide(1);
  };
  $('guideClose').onclick = () => $('guide').close();
  $('guide').addEventListener('close', () => document.activeElement.blur());
  $('help').onclick = $('help2').onclick = openGuide;
}
