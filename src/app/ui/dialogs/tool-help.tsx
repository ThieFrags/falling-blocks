/** строка о предмете крафта для обучения */
import { Fragment } from 'react';
import type { ToolKey } from '../../../domain/types';
import { keys, plural, squareText } from '../../../domain/common/utils';
import { BUCKET_HOLES, DYNAMITE_REACH_CELLS } from '../../../domain/config/shared/tool-effects';
import { TOOLS } from '../../../domain/config/shared/tool-prices';
import { BLUEPRINTS } from '../../../domain/content/cards';
import { ITEMS } from '../../../domain/content/recipes';
import { IngredientIcon, PixelIcon } from '../common/picture';
import { keysOf } from '../key-names';

// у предметов из чертежей описание своё, на карточке
const ABOUT: Record<ToolKey, string> = {
  tnt: `Фигура превращается в динамит. Он взрывает квадрат ${squareText(DYNAMITE_REACH_CELLS)} там, куда упал.`,
  pick: 'Ломает один любой блок. Выбери его стрелками и Enter или кликом. Игра в это время стоит.',
  bucket: `Волна заливает водой до ${plural(BUCKET_HOLES, 'пустоты', 'пустот', 'пустот')} под блоками, чтобы ряды можно было собрать.`,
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
              <IngredientIcon of={item} />
              {`${ITEMS[item][0]} ×${cost[item]}`}
            </Fragment>
          ))}
        </div>
        <div>{ABOUT[tool]}</div>
      </div>
    </div>
  );
}
