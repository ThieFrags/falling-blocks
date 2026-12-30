/** кто есть на стенде: логика, картинка и звук каждого босса */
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
import type { LegendSound } from '../../src/infrastructure/audio/legends/legend-sound';
import { architectSound } from '../../src/infrastructure/audio/legends/architect-sound';
import { eaterSound } from '../../src/infrastructure/audio/legends/eater-sound';
import { keeperSound } from '../../src/infrastructure/audio/legends/keeper-sound';
import { magnitudeSound } from '../../src/infrastructure/audio/legends/magnitude-sound';
import { singularitySound } from '../../src/infrastructure/audio/legends/singularity-sound';
import { twinsSound } from '../../src/infrastructure/audio/legends/twins-sound';

interface Entry {
  legend: Legend;
  view: LegendView;
  sound: LegendSound;
}
// у каждого босса своё состояние боя; стенд передаёт его обратно тому же боссу, поэтому тип здесь стирается
const entry = (legend: unknown, view: unknown, sound: unknown) => ({ legend, view, sound }) as Entry;

export const ROSTER: Entry[] = [
  entry(singularity, singularityView, singularitySound),
  entry(magnitude, magnitudeView, magnitudeSound),
  entry(twins, twinsView, twinsSound),
  entry(eater, eaterView, eaterSound),
  entry(keeper, keeperView, keeperSound),
  entry(architect, architectView, architectSound),
];
