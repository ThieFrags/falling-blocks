/** бои с легендарными боссами в игровом цикле: логика, картинка и звук. Грузится после меню */
import type { AnyBattle } from '../../domain/arena/battle';
import { drainEvents } from '../../domain/arena/battle';
import { legend } from '../../domain/state/state';
import { pressLegend } from '../../domain/mechanics/legends/legend-control';
import { openRunLegend, tickLegend } from '../../domain/mechanics/legends/legend-match';
import {
  closeLegendBus,
  openFilter,
  openLegendBus,
  pauseLegendSound,
  reactLegendSound,
  tickLegendMusic,
} from '../../infrastructure/audio/legends/legend-player';
import { LEGEND_SOUNDS } from '../../infrastructure/audio/legends/legend-sounds';
import { playIntro, stopIntro } from '../../infrastructure/audio/legends/intro-sounds';
import { arenaScene, reactArenaScene, tickArenaScene } from '../effects/legends/arena-scene';
import { releaseArenaKeys, tickArenaKeys } from '../input/arena-keys';

const REAL_TIME = 1; // замедляет бой только стенд

const heard = { battle: null as AnyBattle | null, stage: '', isPaused: false };

// заставка звучит, пока её смотрят: пропустил, и она стихает
function followStage() {
  const { battle, stage, key } = legend;
  if (battle === heard.battle && stage === heard.stage) return;
  if (battle !== heard.battle) (battle ? openLegendBus : closeLegendBus)();
  if (heard.stage === 'intro') stopIntro(!key || legend.left > 0);
  if (key && stage === 'intro') {
    openFilter();
    playIntro(key);
  }
  releaseArenaKeys();
  Object.assign(heard, { battle, stage });
}

export function tickLegends(dt: number) {
  openRunLegend();
  followStage();
  const { key, battle, isPaused } = legend;
  // Только когда пауза сменилась: на ней открывают настройки, и «Настроить на слух» будит звук само.
  // Вышли с паузы в меню: звук снова нужен остальной игре
  if (isPaused !== heard.isPaused) pauseLegendSound(isPaused);
  heard.isPaused = isPaused;
  if (!key || !battle || isPaused) return;
  if (legend.stage === 'fight') tickArenaKeys(dt, pressLegend);
  tickLegend(dt);
  const sound = LEGEND_SOUNDS[key],
    scene = arenaScene();
  if (!scene || scene.battle !== battle) return; // начался следующий бой: он со следующего кадра
  for (const event of drainEvents(battle)) {
    reactArenaScene(event);
    reactLegendSound(sound, battle, event, REAL_TIME);
  }
  if (legend.stage === 'fight') tickLegendMusic(sound, battle, REAL_TIME);
  tickArenaScene(dt);
}
