/** Пожиратель фигур: сидит в поле, требует фигуры и попадается в ловушку. Договор босса */
import { EATER, EATER_MS } from '../../../config/modes/legend-eater';
import { plural } from '../../../common/utils';
import { after } from '../../../arena/battle';
import type { Legend } from '../../../arena/legend';
import { standBody } from '../../../arena/mechanics/body-in-field';
import { eaterScenes, eaterShowcase } from './eater-scenes';
import { type EaterBattle, freshEater } from './eater-state';
import { eaterTricks } from './eater-tricks';
import { orderIfHungry, resolveEater } from './eater-turn';

const { order, bite, damage, digestMoves } = EATER;
const term = plural(order.moves, 'ход', 'хода', 'ходов'),
  bitten = plural(bite.cells, 'ближайший блок', 'ближайших блока', 'ближайших блоков');

export const eater: Legend<EaterBattle> = {
  key: 'eater',
  name: 'Пожиратель фигур',
  line: 'Ммм… палочка. Дай сюда, пока я не взялся за стакан!',
  hp: EATER.hp,
  size: EATER.field,
  phases: [
    {
      name: 'Заказ',
      from: 1,
      rule: `Сидит прямо в стакане и просит фигуру. Не дашь за ${term}: откусит ${bitten} и выплюнет мусором в отмеченные столбцы. Чужая фигура урона не даёт, а он отращивает клетку на боку.`,
      help: `Заведи нужную фигуру в пасть хотя бы одной клеткой: −${damage.feed}. Закрой блоками метки у всех четырёх боков, пол и стена тоже считаются: пойман, −${damage.trap}, и блоки вокруг него разлетятся.`,
    },
    {
      name: 'Несварение',
      from: EATER.secondPhaseFrom,
      rule: `Всё, что съел, через ${plural(digestMoves, 'ход', 'хода', 'ходов')} возвращается по кускам: квадрат четырьмя блоками, палка двумя короткими, уголок зеркальным. Куда упадёт, видно заранее.`,
      help: 'Корми по-прежнему, а выплюнутыми кусками закрывай ряды и последнюю метку ловушки.',
    },
  ],
  extra: freshEater,
  setup: battle => standBody(battle.field, battle.body),
  beforeSpawn: orderIfHungry,
  resolve: resolveEater,
  enterPhase: battle => after(battle, EATER_MS.transform),
  showcase: eaterShowcase,
  tricks: eaterTricks,
  scenes: eaterScenes,
};
