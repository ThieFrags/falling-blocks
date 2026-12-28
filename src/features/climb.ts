/** «Подъём»: правила ступени, осколки, покупки */
import type { Climb, WorkshopId } from '../types';
import { keys } from '../core/utils';
import { climb, run, cat } from '../core/state';
import { loadJson, save } from '../core/storage';
import { CLIMB_RULES } from '../config/difficulty';
import { CLIMB_STEPS, SHARDS, WORKSHOP } from '../data/climb';
import { renderRunPanel } from '../ui/run-panel';
import { gainResources } from './tools';
import { shuffle } from '../core/random';
import { BLUEPRINTS } from '../data/cards';
import { renderInventory } from '../ui/hotbar';
import { offerRelics } from './run';

// «Подъём»: ступени, осколки и мастерская. Сохраняется между заходами, данные в data/climb.
export function loadClimb() {
  Object.assign(
    climb,
    { shards: 0, open: 1, step: 1, best: 0, levels: {} },
    loadJson('climb') as Partial<Climb> | null,
  );
}
export const saveClimb = () => save('climb', JSON.stringify(climb));

// уровень покупки в мастерской; вне «Подъёма» всегда 0
export const workshop = (id: WorkshopId) => (run.active && run.climb ? climb.levels[id] || 0 : 0);

// правила забега: основа и усложнения всех ступеней до выбранной
export function climbRules(step: number) {
  const rules = structuredClone(CLIMB_RULES);
  for (const s of CLIMB_STEPS.slice(0, step)) s.change(rules);
  return rules;
}

export function earnShards(kind: 'room' | 'boss' | 'win', extra = 0) {
  if (!run.climb) return;
  const n = Math.round((SHARDS[kind] + extra) * (1 + SHARDS.perStep * (run.step - 1)));
  climb.shards += n;
  run.shards += n;
  saveClimb();
  renderRunPanel();
}

// цена следующего уровня или undefined, если куплено всё
export const workshopPrice = (id: WorkshopId) => WORKSHOP[id].cost[climb.levels[id] || 0];

export function buyWorkshop(id: WorkshopId) {
  const price = workshopPrice(id);
  if (price === undefined || climb.shards < price) return false;
  climb.shards -= price;
  climb.levels[id] = (climb.levels[id] || 0) + 1;
  saveClimb();
  return true;
}

// всё, что мастерская даёт в начале забега
export function packForClimb(next: () => void) {
  run.lives += workshop('heart');
  gainResources(workshop('pouch') * 6);
  if (workshop('fed')) cat.fish = 3;
  if (workshop('plan')) run.blueprints.push(shuffle(keys(BLUEPRINTS))[0]);
  renderInventory();
  if (workshop('start')) offerRelics('Стартовая сборка', next);
  else next();
}

// победа открывает следующую ступень
export function winClimb() {
  earnShards('win');
  climb.best = Math.max(climb.best, run.step);
  climb.open = Math.max(climb.open, Math.min(CLIMB_STEPS.length, run.step + 1));
  saveClimb();
}
