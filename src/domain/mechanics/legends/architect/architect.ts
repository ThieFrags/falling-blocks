/** Архитектор: заготовка, пока только обычное поле */
import { ARCHITECT } from '../../../config/modes/legend-architect';
import type { Battle } from '../../../arena/battle';
import type { Legend } from '../../../arena/legend';
import { clearRows } from '../../../arena/mechanics/clear-rows';

export type ArchitectBattle = Battle;

export const architect: Legend<ArchitectBattle> = {
  key: 'architect',
  name: 'Архитектор',
  line: '…',
  hp: ARCHITECT.hp,
  size: ARCHITECT.field,
  phases: [{ name: 'Начало', from: 1, rule: 'Обычное поле.', help: 'Собирай ряды.' }],
  extra: () => ({}),
  resolve: battle => clearRows(battle),
  showcase: () => {},
  tricks: [],
  scenes: [],
};
