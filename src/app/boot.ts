/** сборка всего вместе */
import { isPackKey } from '../data/packs';
import { listen } from '../core/events';
import { connectPorts } from '../core/ports';
import { game } from '../core/state';
import { load, loadNumber } from '../core/storage';
import { setHooks } from '../engine/hooks';
import { loadProgress } from '../features/achievements';
import { loadClimb } from '../features/climb';
import { mechanics } from '../features/hooks';
import { openMenu, resetGame, selectPack, suspendGame } from '../features/match';
import { startMusicLoop } from '../audio/player';
import { gameSound } from '../audio/sound';
import { $ } from '../render/dom';
import { icon } from '../render/icons';
import { drawBackground } from '../render/scene';
import { showStage } from '../fx/stage';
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
import { browserStorage, canStore } from './local-storage';
import { loop } from './loop';

export function boot() {
  connectPorts({
    stage: showStage,
    sound: gameSound,
    storage: browserStorage,
    clock: { now: () => performance.now() },
  });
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
