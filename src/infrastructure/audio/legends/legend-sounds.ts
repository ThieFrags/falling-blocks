/** музыка и звуки всех легендарных боссов */
import type { LegendKey } from '../../../domain/types';
import { architectSound } from './architect-sound';
import { eaterSound } from './eater-sound';
import { keeperSound } from './keeper-sound';
import type { LegendSound } from './legend-sound';
import { magnitudeSound } from './magnitude-sound';
import { singularitySound } from './singularity-sound';
import { twinsSound } from './twins-sound';

// состояние боя у каждого своё, см. mechanics/legends/legend-list
export const LEGEND_SOUNDS = {
  magnitude: magnitudeSound,
  twins: twinsSound,
  eater: eaterSound,
  keeper: keeperSound,
  architect: architectSound,
  singularity: singularitySound,
} as unknown as Record<LegendKey, LegendSound>;
