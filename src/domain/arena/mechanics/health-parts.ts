/** здоровье по частям: у каждой своё, лишний урон другой не достаётся, общая полоска показывает сумму */
import type { Point } from '../../types';
import { keys } from '../../common/utils';
import { type AnyBattle, boosted, deal } from '../battle';

export interface HealthPart {
  hp: number;
  maxHp: number;
}
export type HealthParts<K extends string> = Record<K, HealthPart>;

const totalHealth = <K extends string>(parts: HealthParts<K>) =>
  keys(parts).reduce((sum, key) => sum + parts[key].hp, 0);

// Поровну между этими частями, остальные пусты. Нужно, когда общее здоровье задали снаружи
export function shareHealth<K extends string>(parts: HealthParts<K>, total: number, among: K[]) {
  let left = total;
  for (const key of keys(parts)) parts[key].hp = 0;
  among.forEach((key, i) => {
    parts[key].hp = Math.min(parts[key].maxHp, Math.ceil(left / (among.length - i)));
    left -= parts[key].hp;
  });
}

export const isShared = <K extends string>(battle: AnyBattle, parts: HealthParts<K>) =>
  totalHealth(parts) === battle.hp;

// Бой кончается, только когда пусты все части. true: эта часть опустела именно сейчас
export function woundPart(
  battle: AnyBattle,
  part: HealthPart,
  points: number,
  source: string,
  at: Point | null = null,
) {
  const dealt = Math.min(part.hp, Math.round(boosted(battle, points, source)));
  if (battle.status !== 'play' || dealt <= 0) return false;
  part.hp -= dealt;
  deal(battle, dealt, source, at);
  return !part.hp;
}
