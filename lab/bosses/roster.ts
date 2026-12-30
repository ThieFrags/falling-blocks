/** кто есть на стенде: логика, картинка и звук каждого босса */
import { LEGENDS, LEGEND_ORDER } from '../../src/domain/mechanics/legends/legend-list';
import { LEGEND_VIEWS } from '../../src/app/canvas/legends/legend-views';
import { LEGEND_SOUNDS } from '../../src/infrastructure/audio/legends/legend-sounds';

export const ROSTER = LEGEND_ORDER.map(key => ({
  legend: LEGENDS[key],
  view: LEGEND_VIEWS[key],
  sound: LEGEND_SOUNDS[key],
}));
