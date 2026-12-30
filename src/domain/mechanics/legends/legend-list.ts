/** все легендарные боссы */
import type { LegendKey } from '../../types';
import type { Legend } from '../../arena/legend';
import { architect } from './architect/architect';
import { eater } from './eater/eater';
import { keeper } from './keeper/keeper';
import { magnitude } from './magnitude/magnitude';
import { singularity } from './singularity/singularity';
import { twins } from './twins/twins';

// у каждого босса своё состояние боя; оно возвращается тому же боссу, поэтому тип здесь стирается
export const LEGENDS = {
  magnitude,
  twins,
  eater,
  keeper,
  architect,
  singularity,
} as unknown as Record<LegendKey, Legend>;

// в БОСС РАШ идут так же, Сингулярность последней
export const LEGEND_ORDER = Object.keys(LEGENDS) as LegendKey[];
