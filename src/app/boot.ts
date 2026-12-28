/** сборка всего вместе */
import { loadSettings, initSettings } from '../ui/settings';
import { loadProgress } from '../features/achievements';
import { loadClimb } from '../features/climb';
import { game } from '../core/state';
import { loadNumber, load, canStore } from '../core/storage';
import { buildHotbar } from '../ui/hotbar';
import { buildBeatBar } from '../ui/beat-bar';
import { $ } from '../core/utils';
import { icon } from '../render/icons';
import { initScreens } from '../ui/screens';
import { initGuide, openGuide } from '../ui/guide';
import { initPatchNotes } from '../ui/patch-notes';
import { initAchievements } from '../ui/achievements';
import { initKeyboard } from '../input/keyboard';
import { initPointer } from '../input/pointer';
import { selectPack, resetGame, openMenu, suspendGame } from '../engine/game';
import { isPackKey } from '../data/packs';
import { drawBackground } from '../render/scene';
import { startMusicLoop } from '../audio/player';
import { loop } from './loop';

export function boot() {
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
