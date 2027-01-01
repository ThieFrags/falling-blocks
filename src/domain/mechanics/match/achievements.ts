/** счётчики достижений */
import type { AchievementId, AchievementScope, Progress, RelicId, UpgradeId } from '../../types';
import { keys } from '../../common/utils';
import { ACHIEVEMENTS } from '../../content/achievements';
import { isBossKey } from '../../content/bosses';
import { FUSIONS } from '../../content/fusions';
import { emit } from '../../events/events';
import { loadJson, save } from '../../ports/saves';
import { progress } from '../../state/state';

// Счётчики достижений. Механики сообщают о событиях через achieve(), остальное решается здесь.
export function loadProgress() {
  progress.done = (loadJson('achievements') as Progress['done'] | null) ?? {};
  const phases = loadJson('boss-phases');
  progress.phases = Array.isArray(phases) ? phases.filter(isBossKey) : [];
  const fusions = loadJson('fusions');
  progress.fusions = Array.isArray(fusions) ? keys(FUSIONS).filter(id => fusions.includes(id)) : [];
  progress.count = { ...(loadJson('achievement-count') as Progress['count'] | null) };
}

export function achieve(id: AchievementId) {
  const a = ACHIEVEMENTS[id];
  if (progress.done[id]) return;
  progress.count[id] = (progress.count[id] || 0) + 1;
  if (a.scope === 'total') saveTotals();
  if (progress.count[id] < a.need) return;
  progress.done[id] = true;
  save('achievements', JSON.stringify(progress.done));
  emit('achievement', a);
}

// счёт за всё время; остальное живёт до конца партии, боя или лавки
function saveTotals() {
  const totals = keys(ACHIEVEMENTS).filter(id => ACHIEVEMENTS[id].scope === 'total' && progress.count[id]);
  save('achievement-count', JSON.stringify(Object.fromEntries(totals.map(id => [id, progress.count[id]]))));
}

// новая партия, бой или лавка: счётчики этого вида с нуля
export function resetAchievements(scope: AchievementScope) {
  for (const id of keys(ACHIEVEMENTS)) if (ACHIEVEMENTS[id].scope === scope) progress.count[id] = 0;
}

// причмочка доступна, если её не держит невыполненное достижение
export const isUnlocked = (card: UpgradeId | RelicId) =>
  !keys(ACHIEVEMENTS).some(id => ACHIEVEMENTS[id].opens === card && !progress.done[id]);
