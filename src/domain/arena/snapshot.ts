/** снимок боя целиком: поле, здоровье, очередь и всё, что помнит босс */
import type { AnyBattle } from './battle';

// что остаётся нынешним: картинка ещё не забрала события, а причмочки живут дольше хода
const KEPT = { events: true, steps: true, perks: true };

export type BattleSnapshot = Omit<AnyBattle, keyof typeof KEPT>;

// Один и тот же объект в копии тоже один: залипший блок Магнитуды помнят и поле, и отметка.
// Функции в состоянии бывают, например следующий полюс; они общие
function copy<T>(value: T, seen = new Map<unknown, unknown>()): T {
  if (typeof value !== 'object' || value === null) return value;
  const known = seen.get(value);
  if (known) return known as T;
  if (value instanceof Set) return new Set(value) as T;
  const result: object = Array.isArray(value) ? [] : {};
  seen.set(value, result);
  for (const [key, inner] of Object.entries(value)) Object.assign(result, { [key]: copy(inner, seen) });
  return result as T;
}

const copyBattle = (battle: BattleSnapshot): BattleSnapshot =>
  copy(Object.fromEntries(Object.entries(battle).filter(([key]) => !(key in KEPT)))) as BattleSnapshot;

export const snapshotOf = (battle: AnyBattle): BattleSnapshot => copyBattle(battle);

// снимок остаётся целым: к нему можно вернуться ещё раз
export const restore = (battle: AnyBattle, snapshot: BattleSnapshot) =>
  void Object.assign(battle, copyBattle(snapshot), { steps: [] });
