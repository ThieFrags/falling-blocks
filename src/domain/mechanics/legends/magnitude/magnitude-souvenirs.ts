/** Магнитуда и сувениры: блоки тянет к нынешнему полюсу, счёт до смены стоит */
import { MAGNITUDE_LOOKS, MAGNITUDE_MS as MS } from '../../../config/modes/legend-magnitude';
import type { LegendSouvenirs } from '../../../arena/legend';
import { clearRowsWithStrips } from '../../../arena/mechanics/gray-strip';
import { wholeField } from '../../../arena/mechanics/plots';
import { type MagnitudeBattle, refreshThreat } from './turn-poles';

const pulled = ({ field, schedule }: MagnitudeBattle) => wholeField(field, schedule.dir);

export const MAGNITUDE_SOUVENIRS: LegendSouvenirs<MagnitudeBattle> = {
  plots: battle => [pulled(battle)],
  focus: pulled,
  hasOwnPickaxe: true,
  settle(battle, _filled, done) {
    const refresh = () => refreshThreat(battle, battle.flyer !== null);
    refresh(); // дырки и отметка уже другие
    clearRowsWithStrips(battle, {
      look: MAGNITUDE_LOOKS.strip,
      crackMs: MS.crack,
      dir: battle.schedule.dir,
      done() {
        refresh();
        done();
      },
    });
  },
};
