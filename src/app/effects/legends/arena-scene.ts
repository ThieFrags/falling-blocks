/** картинка текущего боя с легендарным боссом: живёт, пока идёт бой */
import type { AnyBattle } from '../../../domain/arena/battle';
import { legend } from '../../../domain/state/state';
import type { LegendScenery } from '../../canvas/legends/legend-view';
import { LEGEND_VIEWS } from '../../canvas/legends/legend-views';
import { tickMotions } from '../../canvas/legends/motion';

const current = { battle: null as AnyBattle | null, scenery: null as LegendScenery | null };

// бой мог смениться между кадрами: первый, кто спросил, создаёт новую картинку
export function arenaScene() {
  const { key, logic, battle } = legend;
  if (!key || !logic || !battle) return null;
  const view = LEGEND_VIEWS[key];
  if (current.battle !== battle) Object.assign(current, { battle, scenery: view.createScene() });
  return { legend: logic, view, battle, scenery: current.scenery! };
}

export function tickArenaScene(dt: number) {
  const scene = arenaScene();
  if (!scene) return;
  tickMotions(scene.scenery.motions, dt);
  scene.scenery.tick?.(scene.battle, dt);
}
