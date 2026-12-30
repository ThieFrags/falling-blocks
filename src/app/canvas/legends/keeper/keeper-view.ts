/** Хранитель времени: заготовка картинки */
import { KEEPER } from '../../../../domain/config/modes/legend-keeper';
import type { KeeperBattle } from '../../../../domain/mechanics/legends/keeper/keeper-copy';
import { drawBlocks, drawFlyer, drawLanding, drawWell } from '../arena-painter';
import type { LegendView } from '../legend-view';
import { createMotions } from '../motion';

const CELL = 30;

export const keeperView: LegendView<KeeperBattle> = {
  size: { width: KEEPER.field.width * CELL, height: KEEPER.field.height * CELL },
  accent: '#7de8e0',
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
