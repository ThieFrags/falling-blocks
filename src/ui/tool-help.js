/** строка о предмете крафта для обучения */
import { TOOLS } from '../config/rules';
import { BLUEPRINTS } from '../data/cards';
import { ITEMS } from '../data/recipes';
import { el } from '../render/dom';
import { icon, itemIcon } from '../render/icons';
import { keysOf } from './key-names';

export const TOOL_HELP = {
  tnt: 'Фигура превращается в динамит. Он взрывает квадрат 3×3 там, куда упал.',
  pick: 'Ломает один любой блок. Выбери его стрелками и Enter или кликом. Игра в это время стоит.',
  bucket: 'Волна заливает водой до 5 пустот под блоками, чтобы ряды можно было собрать.',
};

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
