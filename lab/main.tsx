/** звуковой стенд: слушать музыку и звуки игры, отмечать, что поправить. Открывается на /sound.html */
import { createRoot } from 'react-dom/client';
import { loadGraphics } from '../src/app/canvas/pixi/page-canvas';
import { game } from '../src/domain/state/state';
import { $, dropFocus } from '../src/app/common/dom';
import { notifyUi } from '../src/app/ui/hooks/use-game-state';
import { tickPainters } from '../src/app/ui/hooks/use-paint';
import { startMusicLoop } from '../src/infrastructure/audio/music/player';
import { openMelody } from './melody';
import { readMeter } from './meter';
import { placeText, stepBar, togglePlaying, trackPlace } from './player';
import { soundName } from './sounds';
import { lab } from './state';
import { TRACK_INFO } from './tracks';
import { Lab } from './ui/lab';

const TYPING = 'textarea, select, input',
  SOUND_LASTS_MS = 3000; // почти все звуки короче

function handleKey(e: KeyboardEvent) {
  const target = e.target as HTMLElement;
  if (target.closest(TYPING) || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === 'Space') {
    if (target.closest('button')) return; // на кнопку пришли клавишей Tab: её и нажимают
    e.preventDefault();
    if (!e.repeat) togglePlaying();
  } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
    stepBar(e.code === 'ArrowLeft' ? -1 : 1);
  }
}

// После клика мышью снимаем фокус, иначе пробел нажал бы ту же кнопку вместо паузы
function handleClick(e: MouseEvent) {
  if (!e.detail || (e.target as HTMLElement).closest('textarea, select')) return;
  setTimeout(() => {
    if (!document.activeElement?.closest('textarea, select')) dropFocus();
  });
}

// что звучало в самый громкий момент
function loudPlace() {
  const sound = performance.now() - lab.soundAt < SOUND_LASTS_MS ? lab.sound : null;
  return [lab.isPlaying ? `${lab.track}, ${placeText()}` : '', sound ? `звук «${soundName(sound)}»` : '']
    .filter(Boolean)
    .join(' + ');
}

function frame(time: number) {
  trackPlace();
  readMeter(loudPlace);
  notifyUi();
  tickPainters(time);
  requestAnimationFrame(frame);
}

const opened = location.hash.slice(1);
if (Object.hasOwn(TRACK_INFO, opened)) lab.track = opened as typeof lab.track;
game.state = 'pause';
openMelody();
loadGraphics(localStorage.getItem('blocks-gpu'));
createRoot($('root')).render(<Lab />);
addEventListener('keydown', handleKey);
addEventListener('click', handleClick);
startMusicLoop();
requestAnimationFrame(frame);
