/** сборка игры: подключить порты, окна и ввод, запустить цикл */
import { listen } from '../../domain/events/events';
import { connectPorts } from '../../domain/ports/ports';
import { load, loadNumber } from '../../domain/ports/saves';
import { game } from '../../domain/state/state';
import { setHooks } from '../../domain/engine/hooks';
import { loadProgress } from '../../domain/mechanics/match/achievements';
import { loadClimb } from '../../domain/mechanics/run/climb';
import { mechanics } from '../../domain/mechanics/match/hooks';
import { openMenu, resetGame, suspendGame } from '../../domain/mechanics/match/match';
import { loadMode } from '../../domain/mechanics/match/modes';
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
import { loadParts } from '../ui/common/lazy-part';
import { mountUi } from '../ui/mount';
import { initKeyboard } from '../input/keyboard';
import { initPointer } from '../input/pointer';
import { LISTENERS } from './listeners';
import { loop } from './loop';

export function createGame(storage = browserStorage) {
  connectPorts({
    stage: showStage,
    sound: gameSound,
    storage,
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

  loadMode();
  resetGame();
  openMenu();

  addEventListener('resize', drawBackground);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspendGame();
  });
  startMusicLoop();
  requestAnimationFrame(loop);
  void loadParts();
  if (canStore() && !load('guide')) openGuide(); // в первый раз показываем сами
}
