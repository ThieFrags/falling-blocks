/** Сингулярность: заготовка картинки */
import { SINGULARITY } from '../../../../domain/config/modes/legend-singularity';
import type { SingularityBattle } from '../../../../domain/mechanics/legends/singularity/singularity-state';
import { drawBlocks, drawFlyer, drawLanding, drawWell } from '../arena-painter';
import type { LegendView } from '../legend-view';
import { createMotions } from '../motion';

const CELL = 30;

export const singularityView: LegendView<SingularityBattle> = {
  size: { width: SINGULARITY.field.width * CELL, height: SINGULARITY.field.height * CELL },
  accent: '#ffc27a',
  moves: [],
  createScene: () => ({
    motions: createMotions(),
    react: () => {},
    play: () => {},
    draw(c, battle) {
      drawWell(c, battle.field, CELL);
      drawBlocks(c, battle.field, CELL);
      drawLanding(c, battle, CELL);
      if (battle.flyer) drawFlyer(c, battle.flyer, CELL);
    },
  }),
};
