/** «Подъём»: правила ступени и цены мастерской */
import type { WorkshopId } from '../types';
import { CLIMB_RULES } from '../config/modes/climb-steps';
import { CLIMB_STEPS, WORKSHOP } from '../content/climb';
import { climb, run } from '../state/state';

// уровень покупки в мастерской; вне «Подъёма» всегда 0
export const workshop = (id: WorkshopId) =>
  run.active && run.climb ? (run.workshop ?? climb.levels)[id] || 0 : 0;

// правила забега: основа и усложнения всех ступеней до выбранной
export function climbRules(step: number) {
  const rules = { ...CLIMB_RULES, boss: { ...CLIMB_RULES.boss }, run: { ...CLIMB_RULES.run } };
  for (const s of CLIMB_STEPS.slice(0, step)) s.change(rules);
  return rules;
}

// цена следующего уровня или undefined, если куплено всё
export const workshopPrice = (id: WorkshopId) => WORKSHOP[id].cost[climb.levels[id] || 0];
