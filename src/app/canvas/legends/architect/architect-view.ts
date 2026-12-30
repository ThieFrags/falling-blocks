/** Архитектор: заготовка картинки */
import { ARCHITECT } from '../../../../domain/config/modes/legend-architect';
import type { ArchitectBattle } from '../../../../domain/mechanics/legends/architect/architect-works';
import { drawBlocks, drawFlyer, drawLanding, drawWell } from '../arena-painter';
import type { LegendView } from '../legend-view';
import { createMotions } from '../motion';

const CELL = 30;

export const architectView: LegendView<ArchitectBattle> = {
  size: { width: ARCHITECT.field.width * CELL, height: ARCHITECT.field.height * CELL },
  accent: '#7fb2ff',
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
