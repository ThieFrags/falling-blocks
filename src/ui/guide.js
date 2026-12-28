/** окно обучения */
import { GUIDE } from './guide-pages';
import { guide } from '../core/state';
import { $, el, clamp } from '../core/utils';
import { TOOLS } from '../config/rules';
import { itemIcon, icon } from '../render/icons';
import { ITEMS } from '../data/recipes';
import { keysOf } from './settings';
import { BLUEPRINTS } from '../data/cards';
import { suspendGame } from '../engine/game';
import { save } from '../core/storage';

export const TOOL_HELP = {
  tnt: 'Фигура превращается в динамит. Он взрывает квадрат 3×3 там, куда упал.',
  pick: 'Ломает один любой блок. Выбери его стрелками и Enter или кликом. Игра в это время стоит.',
  bucket: 'Волна заливает водой до 5 пустот под блоками, чтобы ряды можно было собрать.',
};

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

export function toolHelp(k) {
  const tool = TOOLS[k],
    row = el('div', 'tool-help'),
    text = el('div'),
    cost = el('div', 'cost');
  for (const [r, n] of Object.entries(tool.cost)) cost.append(itemIcon(r), `${ITEMS[r][0]} ×${n}`);
  text.append(
    el('b', '', `${tool.name} (клавиша ${keysOf(k)})`),
    cost,
    el('div', '', TOOL_HELP[k] || BLUEPRINTS[k].text),
  );
  row.append(icon(tool.pic, tool.color), text);
  return row;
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
