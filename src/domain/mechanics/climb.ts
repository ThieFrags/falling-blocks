/** «Подъём»: осколки и покупки */
import type { Climb, WorkshopId } from '../types';
import { shuffle } from '../common/random';
import { keys } from '../common/utils';
import { BLUEPRINTS } from '../content/cards';
import { CLIMB_STEPS, SHARDS } from '../content/climb';
import { emit } from '../events/events';
import { loadJson, save } from '../ports/saves';
import { cat, climb, run } from '../state/state';
import { workshop, workshopPrice } from '../rules/climb';
import { offerRelics } from './rewards';
import { gainResources } from './stock';

// «Подъём»: ступени, осколки и мастерская. Сохраняется между заходами, данные в content/climb.
export function loadClimb() {
  Object.assign(
    climb,
    { shards: 0, open: 1, step: 1, best: 0, levels: {} },
    loadJson('climb') as Partial<Climb> | null,
  );
}

export const saveClimb = () => save('climb', JSON.stringify(climb));

export function selectClimbStep(step: number) {
  climb.step = step;
  saveClimb();
}

export function earnShards(kind: 'room' | 'boss' | 'win', extra = 0) {
  if (!run.climb) return;
  const n = Math.round((SHARDS[kind] + extra) * (1 + SHARDS.perStep * (run.step - 1)));
  climb.shards += n;
  run.shards += n;
  saveClimb();
  emit('runChanged');
}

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
  emit('inventoryChanged');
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
