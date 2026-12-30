/** Сингулярность: заготовка боя */
import { SINGULARITY } from '../../../config/modes/legend-singularity';
import type { Legend } from '../../../arena/legend';
import { placeCore } from '../../../arena/mechanics/core-body';
import { showcase } from './singularity-showcase';
import type { SingularityBattle } from './singularity-state';

const { core, phases, grownBy } = SINGULARITY;
const NAMES = ['Притяжение', 'Вдох', 'Голод', 'Вращение', 'Горизонт'];

export const singularity: Legend<SingularityBattle> = {
  key: 'singularity',
  name: 'Сингулярность',
  line: 'Всё возвращается ко мне.',
  hp: SINGULARITY.hp,
  size: SINGULARITY.field,
  phases: phases.map((from, i) => ({ name: NAMES[i], from, rule: '', help: '' })),
  extra: () => ({
    core,
    course: { step: 1, last: 'right', repeats: 0, made: 0 },
    eye: null,
    eyeRest: 0,
    charge: 0,
    marks: 0,
    threat: null,
    threatStep: 0,
    rest: 0,
    rescue: null,
    driftTime: 0,
  }),
  setup: battle => placeCore(battle.field, battle.core),
  enterPhase(battle) {
    if (battle.phase < phases.length - 1) return;
    battle.core = { x: core.x - grownBy, y: core.y - grownBy, size: core.size + 2 * grownBy };
    placeCore(battle.field, battle.core);
  },
  resolve: () => {},
  showcase,
  tricks: [],
  scenes: [],
};
