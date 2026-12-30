/** Хранитель времени: заготовка, пока только обычное поле */
import { KEEPER } from '../../../config/modes/legend-keeper';
import type { Battle } from '../../../arena/battle';
import type { Legend } from '../../../arena/legend';
import { clearRows } from '../../../arena/mechanics/clear-rows';

export type KeeperBattle = Battle;

export const keeper: Legend<KeeperBattle> = {
  key: 'keeper',
  name: 'Хранитель времени',
  line: '…',
  hp: KEEPER.hp,
  size: KEEPER.field,
  phases: [{ name: 'Начало', from: 1, rule: 'Обычное поле.', help: 'Собирай ряды.' }],
  extra: () => ({}),
  resolve: battle => clearRows(battle),
  showcase: () => {},
  tricks: [],
  scenes: [],
};
