/** сборка игры: подключить порты, окна и ввод, запустить цикл */
import { isPackKey } from '../../domain/content/packs';
import { listen } from '../../domain/events/events';
import { connectPorts } from '../../domain/ports/ports';
import { load, loadNumber } from '../../domain/ports/saves';
import { game } from '../../domain/state/state';
import { setHooks } from '../../domain/engine/hooks';
import { loadProgress } from '../../domain/mechanics/match/achievements';
import { loadClimb } from '../../domain/mechanics/run/climb';
import { mechanics } from '../../domain/mechanics/match/hooks';
import { openMenu, resetGame, selectPack, suspendGame } from '../../domain/mechanics/match/match';
import { loadSettings } from '../../domain/mechanics/match/settings';
import { startMusicLoop } from '../../infrastructure/audio/music/player';
import { gameSound } from '../../infrastructure/audio/sound';
import { gameSpeaker } from '../../infrastructure/audio/speaker';
import { browserStorage, canStore } from '../../infrastructure/storage/local-storage';
import { connectSpeaker } from '../common/speaker';
import { drawBackground } from '../canvas/scenery/scene';
import { loadGlow } from '../effects/glow/glow';
import { showStage } from '../effects/stage';
import { openGuide } from '../ui/guide';
import { mountUi } from '../ui/mount';
import { initKeyboard } from '../input/keyboard';
import { initPointer } from '../input/pointer';
import { LISTENERS } from './listeners';
import { loop } from './loop';

export function createGame() {
  connectPorts({
    stage: showStage,
    sound: gameSound,
    storage: browserStorage,
    clock: { now: () => performance.now() },
  });
  connectSpeaker(gameSpeaker);
  setHooks(mechanics);
  listen(LISTENERS);

  loadSettings();
  loadProgress();
  loadClimb();
  game.best = loadNumber('best', 0);
  mountUi();
  loadGlow();
  initKeyboard();
  initPointer();

  const pack = load('pack');
  selectPack(pack && isPackKey(pack) ? pack : game.pack);
  resetGame();
  openMenu();

  addEventListener('resize', drawBackground);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspendGame();
  });
  startMusicLoop();
  requestAnimationFrame(loop);
  if (canStore() && !load('guide')) openGuide(); // в первый раз показываем сами
}
