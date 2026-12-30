/** часы угроз: одна за раз, предупреждение в фигурах, после удара передышка */
interface Counted {
  left: number; // фигур до удара
}
export interface ThreatClock<T extends Counted> {
  threat: T | null;
  threatStep: number; // какая по счёту в плане
  rest: number; // фигур передышки
}

// что объявить следующим; null: рано или план пуст
export function nextInPlan<K>(clock: ThreatClock<Counted>, plan: K[]): K | null {
  if (clock.threat || clock.rest > 0 || !plan.length) return null;
  return plan[clock.threatStep++ % plan.length];
}

// фигура легла: отсчитать её. 'strike': пора бить
export function countThreat(clock: ThreatClock<Counted>): 'rest' | 'warned' | 'strike' {
  if (!clock.threat) {
    clock.rest = Math.max(0, clock.rest - 1);
    return 'rest';
  }
  clock.threat.left--;
  return clock.threat.left > 0 ? 'warned' : 'strike';
}
