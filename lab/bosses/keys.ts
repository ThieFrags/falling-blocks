/** Клавиши стенда: те же, что в игре. */
import {
  pressArenaKey,
  releaseArenaKey,
  releaseArenaKeys,
  tickArenaKeys,
} from '../../src/app/input/arena-keys';
import { DEFAULT_BINDS } from '../../src/domain/config/shared/keyboard-keys';
import { settings } from '../../src/domain/state/state';
import { current, lab, press } from './arena-state';

export const tickHeld = (ms: number) => tickArenaKeys(ms, press);

const isTyping = (e: KeyboardEvent) =>
  e.target instanceof HTMLElement && e.target.matches('textarea, input[type="number"], select');

export function initKeys() {
  // сохранений игрока стенд не читает: клавиши как в новой игре
  settings.binds = structuredClone(DEFAULT_BINDS);
  addEventListener('keydown', e => {
    if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyP') {
      if (!e.repeat) lab.isPaused = !lab.isPaused;
    } else if (lab.tab !== 'look') pressArenaKey(e, current().legend, press);
  });
  addEventListener('keyup', e => releaseArenaKey(e.code));
  addEventListener('blur', releaseArenaKeys);
}
