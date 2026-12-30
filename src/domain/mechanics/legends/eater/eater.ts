/** Пожиратель фигур: заготовка, пока только обычное поле */
import { EATER } from '../../../config/modes/legend-eater';
import type { Battle } from '../../../arena/battle';
import type { Legend } from '../../../arena/legend';
import { clearRows } from '../../../arena/mechanics/clear-rows';

export type EaterBattle = Battle;

export const eater: Legend<EaterBattle> = {
  key: 'eater',
  name: 'Пожиратель фигур',
  line: '…',
  hp: EATER.hp,
  size: EATER.field,
  phases: [{ name: 'Начало', from: 1, rule: 'Обычное поле.', help: 'Собирай ряды.' }],
  extra: () => ({}),
  resolve: battle => clearRows(battle),
  showcase: () => {},
  tricks: [],
  scenes: [],
};
