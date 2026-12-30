/** строка о предмете крафта для обучения */
import { Fragment } from 'react';
import type { ToolKey } from '../../../domain/types';
import { keys, plural, squareText } from '../../../domain/common/utils';
import { BUCKET_HOLES, DYNAMITE_REACH_CELLS } from '../../../domain/config/shared/tool-effects';
import { TOOLS } from '../../../domain/config/shared/tool-prices';
import { SOUVENIRS } from '../../../domain/content/cards';
import { ITEMS } from '../../../domain/content/recipes';
import { IngredientIcon, PixelIcon } from '../common/picture';
import { keysOf } from '../key-names';

// у предметов, которые бывают только в забеге, описание с карточки сувенира
const ABOUT: Record<ToolKey, string> = {
  tnt: `Фигура превращается в динамит. Он взрывает квадрат ${squareText(DYNAMITE_REACH_CELLS)} там, куда упал.`,
  pick: `${SOUVENIRS.pick.text}. Наведи прицел стрелками или мышью, подтверди Enter или кликом. При прицеливании игра стоит.`,
  bucket: `Волна заливает водой до ${plural(BUCKET_HOLES, 'пустоты', 'пустот', 'пустот')} под блоками, чтобы ряды можно было собрать.`,
  cart: SOUVENIRS.cart.text,
  magnet: SOUVENIRS.magnet.text,
  rewind: SOUVENIRS.rewind.text,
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
