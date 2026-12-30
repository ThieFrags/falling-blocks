/** лечение босса не выше заданного потолка */
import type { AnyBattle } from '../battle';

// возвращает, сколько здоровья прибавилось на самом деле
export function heal(battle: AnyBattle, points: number, ceiling = battle.maxHp) {
  const healed = Math.max(0, Math.min(Math.round(points), Math.floor(ceiling) - battle.hp));
  battle.hp += healed;
  return healed;
}
