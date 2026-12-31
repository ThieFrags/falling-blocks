/** страницы, общие для нескольких режимов: бонусы поля и предметы */
import { keys, plural, resources } from '../../../../domain/common/utils';
import { COLOR_BLAST } from '../../../../domain/config/shared/color-blasts';
import { COLORS } from '../../../../domain/config/shared/piece-shapes';
import { RESOURCE_INCOME } from '../../../../domain/config/shared/resource-income';
import { TOOLS } from '../../../../domain/config/shared/tool-prices';
import { ToolHelp } from '../tool-help';
import { art } from './page';
import type { GuidePage } from './page';

export const FIELD_BONUSES: GuidePage = {
  title: 'Бонусы на поле',
  draw(c) {
    const { many, say } = art(c);
    const list: number[][] = [];
    for (let x = 0; x < 4; x++) for (let y = 2; y < 5; y++) list.push([x + 1, y]);
    many(list, COLORS[5]);
    say(String(COLOR_BLAST.minCells), 60, 20, 22, '#ffd166');
    say('→', 145, 70, 26);
    say('💥', 220, 65, 46);
  },
  text: () => [
    `Цветной взрыв: ${plural(COLOR_BLAST.minCells, 'клетка', 'клетки', 'клеток')} одного цвета рядом взрываются. По диагонали не считается.`,
    'Блоки сверху падают вниз, и бывает цепная реакция. Чем она длиннее, тем больше очков.',
    'Радужная клетка ★ запоминает цвет, на который упала. Собери ряд с ней, и весь этот цвет исчезнет.',
    'Комбо: убирай что-нибудь каждой фигурой подряд, и очков всё больше.',
    'T-spin: докрути фигуру T в тесную щель. Такой ряд стоит намного дороже.',
  ],
};

export const CRAFT_TOOLS: GuidePage = {
  title: 'Крафт предметов',
  text: () => [
    `За ряд или цветной взрыв выпадают ${resources(RESOURCE_INCOME.perRow)}: палки, железо или порох.`,
    'Предметы лежат в панели под полем. Загорелся, значит хватает ресурсов: нажми его или клавишу.',
  ],
  rows: () =>
    keys(TOOLS)
      .filter(tool => !TOOLS[tool].runOnly)
      .map(tool => <ToolHelp key={tool} tool={tool} />),
};
