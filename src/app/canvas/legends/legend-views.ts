/** облик всех легендарных боссов */
import type { LegendKey } from '../../../domain/types';
import { architectView } from './architect/architect-view';
import { eaterView } from './eater/eater-view';
import { keeperView } from './keeper/keeper-view';
import type { LegendView } from './legend-view';
import { magnitudeView } from './magnitude/magnitude-view';
import { singularityView } from './singularity/singularity-view';
import { twinsView } from './twins/twins-view';

// состояние боя у каждого своё, см. mechanics/legends/legend-list
export const LEGEND_VIEWS = {
  magnitude: magnitudeView,
  twins: twinsView,
  eater: eaterView,
  keeper: keeperView,
  architect: architectView,
  singularity: singularityView,
} as unknown as Record<LegendKey, LegendView>;
