/** Магнитуда: заготовка, пока только обычное поле */
import { MAGNITUDE } from '../../../config/modes/legend-magnitude';
import type { Battle } from '../../../arena/battle';
import type { Legend } from '../../../arena/legend';
import { clearRows } from '../../../arena/mechanics/clear-rows';

export type MagnitudeBattle = Battle;

export const magnitude: Legend<MagnitudeBattle> = {
  key: 'magnitude',
  name: 'Магнитуда',
  line: '…',
  hp: MAGNITUDE.hp,
  size: MAGNITUDE.field,
  phases: [{ name: 'Начало', from: 1, rule: 'Обычное поле.', help: 'Собирай ряды.' }],
  extra: () => ({}),
  resolve: battle => clearRows(battle),
  showcase: () => {},
  tricks: [],
  scenes: [],
};
