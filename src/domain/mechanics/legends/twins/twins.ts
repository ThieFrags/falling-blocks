/** Близнецы: заготовка, пока только обычное поле */
import { TWINS } from '../../../config/modes/legend-twins';
import type { Battle } from '../../../arena/battle';
import type { Legend } from '../../../arena/legend';
import { clearRows } from '../../../arena/mechanics/clear-rows';

export type TwinsBattle = Battle;

export const twins: Legend<TwinsBattle> = {
  key: 'twins',
  name: 'Близнецы',
  line: '…',
  hp: TWINS.hp,
  size: TWINS.field,
  phases: [{ name: 'Начало', from: 1, rule: 'Обычное поле.', help: 'Собирай ряды.' }],
  extra: () => ({}),
  resolve: battle => clearRows(battle),
  showcase: () => {},
  tricks: [],
  scenes: [],
};
