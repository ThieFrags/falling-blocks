/** панель крафта */
import { TOOLS } from '../../domain/config/rules';
import { ITEMS } from '../../domain/content/recipes';
import { cat, run, settings, tools } from '../../domain/state/state';
import { toolCost, toolKeys } from '../../domain/rules/perks';
import { feedCat } from '../../domain/mechanics/cat';
import { canAfford } from '../../domain/mechanics/stock';
import { useTool } from '../../domain/mechanics/tools';
import { $, el } from '../common/dom';
import { icon, itemIcon } from '../canvas/icons';
import { keyName } from './key-names';

// Нижняя панель крафта: ресурсы, предметы и, в забеге, кот с рыбой.
export function buildHotbar() {
  for (const k in tools.stock) {
    const box = el('div', 'stock');
    box.id = 'res-' + k;
    box.title = ITEMS[k][0];
    box.append(itemIcon(k), el('b', '', '0'));
    $('res').append(box);
  }
  for (const [k, tool] of Object.entries(TOOLS)) {
    const b = el('button', 'tool-slot'),
      text = el('span', 'tool-text'),
      cost = el('span', 'cost');
    b.type = 'button';
    b.id = 'tool-' + k;
    for (const r in tool.cost) {
      const part = el('span', 'need');
      part.dataset.res = r;
      part.append(itemIcon(r), el('b'));
      cost.append(part);
    }
    text.append(el('strong', '', tool.name), cost);
    b.append(el('kbd'), icon(tool.pic, tool.color), text);
    // судим по нажатию, а не по отпусканию: в ритме это важно
    b.onpointerdown = e => {
      e.preventDefault();
      useTool(k, false, e.timeStamp);
    };
    b.onclick = e => {
      if (e.detail === 0) useTool(k);
    };
    $('tools').append(b);
  }
  // кот: рыба вместо ресурсов
  const fish = el('button', 'tool-slot'),
    text = el('span', 'tool-text'),
    cost = el('span', 'cost'),
    part = el('span', 'need enough'),
    count = el('b', '', '0');
  count.id = 'fishCount';
  fish.type = 'button';
  fish.id = 'tool-fish';
  part.append(icon('fish'), count);
  cost.append(part);
  text.append(el('strong', '', 'Кот'), cost);
  fish.append(el('kbd'), icon('cat'), text);
  fish.onclick = () => {
    feedCat();
    fish.blur();
  };
  $('tools').append(fish);
}

export function renderInventory() {
  for (const k in tools.stock) $('res-' + k).lastChild.textContent = tools.stock[k];
  $('tool-fish').hidden = !run.active;
  $('tool-fish').disabled = !cat.fish;
  const available = toolKeys();
  $('tools').dataset.count = available.length + (run.active ? 1 : 0);
  for (const [k, tool] of Object.entries(TOOLS)) {
    const b = $('tool-' + k),
      price = toolCost(k);
    b.hidden = !available.includes(k);
    if (b.hidden) continue;
    b.disabled = !canAfford(k);
    b.classList.toggle('free', !Object.keys(price).length);
    for (const part of b.querySelectorAll('.need')) {
      const have = tools.stock[part.dataset.res],
        need = price[part.dataset.res] ?? 0;
      part.lastChild.textContent = Math.min(have, need) + '/' + need;
      part.classList.toggle('enough', have >= need);
    }
    const words = Object.entries(price).map(([r, n]) => ITEMS[r][0] + ' ' + n);
    b.setAttribute('aria-label', tool.name + ': ' + (words.join(', ') || 'бесплатно'));
  }
}

export function renderHotbarKeys() {
  for (const k of [...Object.keys(TOOLS), 'fish'])
    $('tool-' + k).querySelector('kbd').textContent = keyName(settings.binds[k][0] ?? '');
}
