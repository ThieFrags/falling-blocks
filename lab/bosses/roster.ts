/** кто есть на стенде: логика и картинка каждого босса */
import type { Legend } from '../../src/domain/arena/legend';
import { architect } from '../../src/domain/mechanics/legends/architect/architect';
import { eater } from '../../src/domain/mechanics/legends/eater/eater';
import { keeper } from '../../src/domain/mechanics/legends/keeper/keeper';
import { magnitude } from '../../src/domain/mechanics/legends/magnitude/magnitude';
import { singularity } from '../../src/domain/mechanics/legends/singularity/singularity';
import { twins } from '../../src/domain/mechanics/legends/twins/twins';
import { architectView } from '../../src/app/canvas/legends/architect/architect-view';
import { eaterView } from '../../src/app/canvas/legends/eater/eater-view';
import { keeperView } from '../../src/app/canvas/legends/keeper/keeper-view';
import type { LegendView } from '../../src/app/canvas/legends/legend-view';
import { magnitudeView } from '../../src/app/canvas/legends/magnitude/magnitude-view';
import { singularityView } from '../../src/app/canvas/legends/singularity/singularity-view';
import { twinsView } from '../../src/app/canvas/legends/twins/twins-view';

interface Entry {
  legend: Legend;
  view: LegendView;
}
// у каждого босса своё состояние боя; стенд передаёт его обратно тому же боссу, поэтому тип здесь стирается
const entry = (legend: unknown, view: unknown) => ({ legend, view }) as Entry;

export const ROSTER: Entry[] = [
  entry(singularity, singularityView),
  entry(magnitude, magnitudeView),
  entry(twins, twinsView),
  entry(eater, eaterView),
  entry(keeper, keeperView),
  entry(architect, architectView),
];
