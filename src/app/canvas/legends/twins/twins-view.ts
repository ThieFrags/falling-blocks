/** Близнецы: заготовка картинки */
import { TWINS } from '../../../../domain/config/modes/legend-twins';
import type { TwinsBattle } from '../../../../domain/mechanics/legends/twins/twins-battle';
import { drawBlocks, drawFlyer, drawLanding, drawWell } from '../arena-painter';
import type { LegendView } from '../legend-view';
import { createMotions } from '../motion';

const CELL = 30;

export const twinsView: LegendView<TwinsBattle> = {
  size: { width: TWINS.field.width * CELL, height: TWINS.field.height * CELL },
  accent: '#f2b134',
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
