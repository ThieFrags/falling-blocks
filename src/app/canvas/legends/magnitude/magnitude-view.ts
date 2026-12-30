/** Магнитуда: заготовка картинки */
import { MAGNITUDE } from '../../../../domain/config/modes/legend-magnitude';
import type { MagnitudeBattle } from '../../../../domain/mechanics/legends/magnitude/magnitude';
import { drawBlocks, drawFlyer, drawLanding, drawWell } from '../arena-painter';
import type { LegendView } from '../legend-view';
import { createMotions } from '../motion';

const CELL = 30;

export const magnitudeView: LegendView<MagnitudeBattle> = {
  size: { width: MAGNITUDE.field.width * CELL, height: MAGNITUDE.field.height * CELL },
  accent: '#ff5d6c',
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
