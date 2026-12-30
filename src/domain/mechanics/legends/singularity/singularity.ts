/** Сингулярность: заготовка, пока только обычное поле */
import { SINGULARITY } from '../../../config/modes/legend-singularity';
import type { Battle } from '../../../arena/battle';
import type { Legend } from '../../../arena/legend';
import { clearRows } from '../../../arena/mechanics/clear-rows';

export type SingularityBattle = Battle;

export const singularity: Legend<SingularityBattle> = {
  key: 'singularity',
  name: 'Сингулярность',
  line: '…',
  hp: SINGULARITY.hp,
  size: SINGULARITY.field,
  phases: [{ name: 'Начало', from: 1, rule: 'Обычное поле.', help: 'Собирай ряды.' }],
  extra: () => ({}),
  resolve: battle => clearRows(battle),
  showcase: () => {},
  tricks: [],
  scenes: [],
};
