/** «Подъём»: осколки и покупки */
import type { Climb, WorkshopId } from '../../types';
import { SHARDS, WORKSHOP_POWER } from '../../config/modes/climb-workshop';
import { CLIMB_STEPS } from '../../content/climb';
import { loadJson, save } from '../../ports/saves';
import { climb, run } from '../../state/state';
import { workshop, workshopPrice } from '../../rules/climb';
import { offerRelics } from '../rewards/rewards';
import { gainResources } from '../tools/stock';
import { unpaidShards } from './run-save';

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

export function earnShards(kind: 'room' | 'boss' | 'legend' | 'win', extra = 0) {
  if (!run.climb) return;
  const n = Math.round((SHARDS[kind] + extra) * (1 + SHARDS.stepShare * (run.step - 1)));
  run.shards += n;
  climb.shards += unpaidShards(n);
  saveClimb();
}

export function buyWorkshop(id: WorkshopId) {
  const price = workshopPrice(id);
  if (price === undefined || climb.shards < price) return false;
  climb.shards -= price;
  climb.levels[id] = (climb.levels[id] || 0) + 1;
  saveClimb();
  return true;
}

// что мастерская даёт в начале забега; рыбу и второй сувенир выдаёт rewards/souvenirs
export function packForClimb(next: () => void) {
  run.lives += workshop('heart') * WORKSHOP_POWER.heart.hearts;
  gainResources(workshop('pouch') * WORKSHOP_POWER.pouch.resources);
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
