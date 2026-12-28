/** ресурсы: добыча и оплата */
import type { Resource, ToolKey } from '../types';
import { shuffle } from '../common/random';
import { keys } from '../common/utils';
import { emit } from '../events/events';
import { run, tools } from '../state/state';
import { toolCost, toolKeys } from '../rules/perks';

const costOf = (k: ToolKey) => Object.entries(toolCost(k)) as [Resource, number][];

export const canAfford = (k: ToolKey) =>
  toolKeys().includes(k) && costOf(k).every(([r, n]) => tools.stock[r] >= n);

export const payFor = (k: ToolKey) => {
  for (const [r, n] of costOf(k)) tools.stock[r] -= n;
  run.crafted++;
  emit('inventoryChanged');
};

export function gainResources(n: number) {
  while (n--) {
    if (!tools.bag.length) tools.bag = shuffle(['S', 'S', 'I', 'I', 'Y', 'Y']);
    tools.stock[tools.bag.pop()!]++;
  }
  emit('inventoryChanged');
}

export const stockTotal = () => Object.values(tools.stock).reduce((a, b) => a + b, 0);

// заплатить любыми: берём то, чего больше всего
export function payAny(n: number) {
  for (let i = 0; i < n; i++) {
    const k = keys(tools.stock).sort((a, b) => tools.stock[b] - tools.stock[a])[0];
    tools.stock[k]--;
  }
  emit('inventoryChanged');
}
