/** сборка игры: подключить порты, окна и ввод, запустить цикл */
import { isPackKey } from '../../domain/content/packs';
import { listen } from '../../domain/events/events';
import { connectPorts } from '../../domain/ports/ports';
import { load, loadNumber } from '../../domain/ports/saves';
import { game } from '../../domain/state/state';
import { setHooks } from '../../domain/engine/hooks';
import { loadProgress } from '../../domain/mechanics/achievements';
import { loadClimb } from '../../domain/mechanics/climb';
import { mechanics } from '../../domain/mechanics/hooks';
import { openMenu, resetGame, selectPack, suspendGame } from '../../domain/mechanics/match';
import { loadSettings } from '../../domain/mechanics/settings';
import { startMusicLoop } from '../../infrastructure/audio/player';
import { gameSound } from '../../infrastructure/audio/sound';
import { gameSpeaker } from '../../infrastructure/audio/speaker';
import { browserStorage, canStore } from '../../infrastructure/storage/local-storage';
import { $ } from '../common/dom';
import { connectSpeaker } from '../common/speaker';
import { icon } from '../canvas/icons';
import { drawBackground } from '../canvas/scene';
import { showStage } from '../effects/stage';
import { buildBeatBar } from '../ui/beat-bar';
import { initGameScreen } from '../ui/game-screen';
import { openGuide } from '../ui/guide';
import { buildHotbar, renderHotbarKeys } from '../ui/hotbar';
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
  buildHotbar();
  renderHotbarKeys();
  buildBeatBar();
  $('pause').append(icon('pause'));
  $('badge').prepend(icon('lock'));
  initGameScreen();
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
