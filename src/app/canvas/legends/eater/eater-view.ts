/** Пожиратель фигур: заготовка картинки */
import { EATER } from '../../../../domain/config/modes/legend-eater';
import type { EaterBattle } from '../../../../domain/mechanics/legends/eater/eater-state';
import { drawBlocks, drawFlyer, drawLanding, drawWell } from '../arena-painter';
import type { LegendView } from '../legend-view';
import { createMotions } from '../motion';

const CELL = 30;

export const eaterView: LegendView<EaterBattle> = {
  size: { width: EATER.field.width * CELL, height: EATER.field.height * CELL },
  accent: '#7fd35a',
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
