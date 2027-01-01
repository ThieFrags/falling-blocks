/** ресурсы: добыча и оплата */
import type { Resource, ToolKey } from '../../types';
import { shuffle } from '../../common/random';
import { keys } from '../../common/utils';
import { RESOURCE_BAG_COPIES } from '../../config/shared/resource-income';
import { RUN_INCOME_SHARE } from '../../config/modes/rogue-resource-income';
import { FUSIONS_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { cat, run, tools } from '../../state/state';
import { isBossRush, usesResources } from '../../rules/mode';
import { hasFusion } from '../../rules/fusions';
import { chargeCount, isForgeFree, isFreeRewind, toolCost, toolKeys } from '../../rules/perks';
import { shortCircuit } from '../bosses/boss-phases';

const costOf = (k: ToolKey) => Object.entries(toolCost(k)) as [Resource, number][];

export function canAfford(k: ToolKey) {
  if (isBossRush()) return chargeCount(k) > 0;
  return toolKeys().includes(k) && costOf(k).every(([r, n]) => tools.stock[r] >= n);
}

export function payFor(k: ToolKey) {
  if (isBossRush()) {
    tools.charges[k] = chargeCount(k) - 1;
  } else if (isFreeRewind(k)) {
    run.loopUsed = true; // очередь «Золотой кузни» на это не тратится
  } else {
    if (isForgeFree() && hasFusion('smith')) {
      cat.fish += FUSIONS_POWER.smith.fish;
      emit('bonus', 'Кот-кузнец выковал рыбу');
    }
    for (const [r, n] of costOf(k)) tools.stock[r] -= n;
    run.crafted++;
  }
  shortCircuit(k);
}

const ROUNDING = 1e-9; // семь раз по 1/7 это ровно один ресурс, а не 0,999…

const RESOURCES: Resource[] = ['S', 'I', 'Y'];
const fullBag = () => RESOURCES.flatMap(r => Array<Resource>(RESOURCE_BAG_COPIES).fill(r));

// base: обычный доход, забегу достаётся только его доля; extra: прибавка причмочек, целиком.
// Дробная часть ждёт следующего раза.
export function gainResources(base: number, extra = 0) {
  if (!usesResources()) return;
  tools.change += base * (run.active ? RUN_INCOME_SHARE : 1) + extra;
  const whole = Math.floor(tools.change + ROUNDING);
  tools.change = Math.max(0, tools.change - whole);
  for (let i = 0; i < whole; i++) {
    if (!tools.bag.length) tools.bag = shuffle(fullBag());
    tools.stock[tools.bag.pop()!]++;
  }
}

export const stockTotal = () => Object.values(tools.stock).reduce((a, b) => a + b, 0);

// заплатить любыми: берём то, чего больше всего
export function payAny(n: number) {
  for (let i = 0; i < n; i++) {
    const k = keys(tools.stock).sort((a, b) => tools.stock[b] - tools.stock[a])[0];
    tools.stock[k]--;
  }
}
