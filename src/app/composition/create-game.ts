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
import { startMusicLoop } from '../../infrastructure/audio/player';
import { gameSound } from '../../infrastructure/audio/sound';
import { gameSpeaker } from '../../infrastructure/audio/speaker';
import { browserStorage, canStore } from '../../infrastructure/storage/local-storage';
import { $ } from '../common/dom';
import { connectSpeaker } from '../common/speaker';
import { icon } from '../canvas/icons';
import { drawBackground } from '../canvas/scene';
import { showStage } from '../effects/stage';
import { initAchievements } from '../ui/achievements';
import { buildBeatBar } from '../ui/beat-bar';
import { initGuide, openGuide } from '../ui/guide';
import { buildHotbar } from '../ui/hotbar';
import { initPatchNotes } from '../ui/patch-notes';
import { initScreens } from '../ui/screens';
import { initSettings, loadSettings } from '../ui/settings';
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
  buildHotbar();
  buildBeatBar();
  for (const [id, name] of [
    ['pause', 'pause'],
    ['help', 'question'],
    ['open', 'gear'],
  ] as const)
    $(id).append(icon(name));
  $('badge').prepend(icon('lock'));
  initScreens();
  initSettings();
  initGuide();
  initPatchNotes();
  initAchievements();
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
