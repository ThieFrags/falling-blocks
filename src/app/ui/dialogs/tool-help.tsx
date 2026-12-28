/** строка о предмете крафта для обучения */
import { Fragment } from 'react';
import type { IconKey, ToolKey } from '../../../domain/types';
import { keys } from '../../../domain/common/utils';
import { TOOLS } from '../../../domain/config/rules';
import { BLUEPRINTS } from '../../../domain/content/cards';
import { ITEMS } from '../../../domain/content/recipes';
import { PixelIcon } from '../common/picture';
import { keysOf } from '../key-names';

// у предметов из чертежей описание своё, на карточке
const ABOUT: Record<ToolKey, string> = {
  tnt: 'Фигура превращается в динамит. Он взрывает квадрат 3×3 там, куда упал.',
  pick: 'Ломает один любой блок. Выбери его стрелками и Enter или кликом. Игра в это время стоит.',
  bucket: 'Волна заливает водой до 5 пустот под блоками, чтобы ряды можно было собрать.',
  cart: BLUEPRINTS.cart.text,
  magnet: BLUEPRINTS.magnet.text,
  rewind: BLUEPRINTS.rewind.text,
};

export function ToolHelp({ tool }: { tool: ToolKey }) {
  const { name, pic, color, cost } = TOOLS[tool];
  return (
    <div className="tool-help">
      <PixelIcon name={pic} color={color} />
      <div>
        <b>
          {name} (клавиша {keysOf(tool)})
        </b>
        <div className="cost">
          {keys(cost).map(item => (
            <Fragment key={item}>
              <PixelIcon name={ITEMS[item][1] as IconKey} />
              {`${ITEMS[item][0]} ×${cost[item]}`}
            </Fragment>
          ))}
        </div>
        <div>{ABOUT[tool]}</div>
      </div>
    </div>
  );
}
