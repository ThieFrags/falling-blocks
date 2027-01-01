/** сплавы редких причмочек: что собрано, что можно собрать и сколько мест занято */
import type { FusionId, RelicId } from '../types';
import { keys } from '../common/utils';
import { BOSS_DAMAGE } from '../config/modes/boss-fight';
import { FUSIONS_POWER } from '../config/modes/rogue-upgrades';
import { FUSIONS } from '../content/fusions';
import { run } from '../state/state';
import { isUseful } from './perks';

// Части остаются в run.relics и работают как раньше, run.fusions помнит, какие из них сплавлены

// одной части не хватает сувенира: спит и добавка
export const hasFusion = (id: FusionId) =>
  run.active && run.fusions.includes(id) && FUSIONS[id].parts.every(part => isUseful(part));

// сплав, внутри которого лежит эта причмочка
export const fusionWith = (id: RelicId) => run.fusions.find(key => FUSIONS[key].parts.includes(id));

// сплав занимает одно место вместо двух
export const takenSlots = () => run.relics.length - run.fusions.length;

// обе части на руках и работают
export const readyFusions = () =>
  keys(FUSIONS).filter(
    id =>
      !run.fusions.includes(id) &&
      FUSIONS[id].parts.every(part => run.relics.includes(part) && isUseful(part)),
  );

// с чем из собранного сольётся эта причмочка
export function partnerOf(id: RelicId): RelicId | undefined {
  if (fusionWith(id)) return undefined;
  const recipe = keys(FUSIONS).find(key => FUSIONS[key].parts.includes(id));
  return recipe && FUSIONS[recipe].parts.find(part => part !== id && run.relics.includes(part));
}

// урон радуги за клетку, с «Неоном» больше
export const rainbowDamage = () =>
  BOSS_DAMAGE.rainbowPerCell * (hasFusion('neon') ? FUSIONS_POWER.neon.damage : 1);

// «Палочный экспресс»: сколько к комбо добавит сама фигура
export const stickCombo = (isStick: boolean) =>
  isStick && hasFusion('express') ? FUSIONS_POWER.express.comboMoves : 0;
