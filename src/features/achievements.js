/** счётчики достижений */
import { progress } from '../core/state';
import { loadJson, save } from '../core/storage';
import { ACHIEVEMENTS } from '../data/achievements';
import { announceAchievement } from '../ui/achievements';

// Счётчики достижений. Механики сообщают о событиях через achieve(), остальное решается здесь.
export function loadProgress() {
  progress.done = loadJson('achievements') || {};
  progress.count = { ...loadJson('achievement-count') };
}

export function achieve(id) {
  const a = ACHIEVEMENTS[id];
  if (progress.done[id]) return;
  progress.count[id] = (progress.count[id] || 0) + 1;
  if (a.scope === 'total') save('achievement-count', JSON.stringify({ [id]: progress.count[id] }));
  if (progress.count[id] < a.need) return;
  progress.done[id] = true;
  save('achievements', JSON.stringify(progress.done));
  announceAchievement(a);
}

// новая партия, бой или лавка: счётчики этого вида с нуля
export function resetAchievements(scope) {
  for (const id in ACHIEVEMENTS) if (ACHIEVEMENTS[id].scope === scope) progress.count[id] = 0;
}

// причмочка доступна, если её не держит невыполненное достижение
export const isUnlocked = card =>
  !Object.entries(ACHIEVEMENTS).some(([id, a]) => a.opens === card && !progress.done[id]);
