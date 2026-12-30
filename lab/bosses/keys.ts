/** Клавиши стенда: те же, что в игре, и свои для особых приёмов. */
import type { ArenaAction } from '../../src/domain/arena/legend';
import { KEY_HOLD } from '../../src/domain/config/shared/player-settings';
import { lab, press } from './arena-state';

const KEYS: Record<string, ArenaAction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Space: 'drop',
  KeyX: 'cw',
  KeyZ: 'ccw',
  KeyA: 'half',
  KeyC: 'hold',
  ShiftLeft: 'hold',
  KeyF: 'power',
  KeyQ: 'powerLeft',
  KeyE: 'powerRight',
};
export const KEY_LABELS: Record<ArenaAction, string> = {
  left: '←',
  right: '→',
  up: '↑',
  down: '↓',
  drop: 'Пробел',
  cw: 'X',
  ccw: 'Z',
  half: 'A',
  hold: 'C',
  power: 'F',
  powerLeft: 'Q',
  powerRight: 'E',
};
const REPEATED: ArenaAction[] = ['left', 'right', 'up', 'down'];

// удерживаемая стрелка: пауза, потом быстрый повтор
const held = { action: null as ArenaAction | null, left: 0 };

export function tickHeld(ms: number) {
  if (!held.action) return;
  held.left -= ms;
  while (held.left <= 0) {
    held.left += KEY_HOLD.arr.start || 1;
    press(held.action, true);
  }
}

const isTyping = (e: KeyboardEvent) =>
  e.target instanceof HTMLElement && e.target.matches('textarea, input[type="number"], select');

export function initKeys() {
  addEventListener('keydown', e => {
    if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyP') {
      if (!e.repeat) lab.isPaused = !lab.isPaused;
      return;
    }
    const action = KEYS[e.code];
    if (!action || lab.tab === 'look') return;
    e.preventDefault();
    if (e.repeat) return;
    press(action);
    if (REPEATED.includes(action)) Object.assign(held, { action, left: KEY_HOLD.das.start });
  });
  addEventListener('keyup', e => {
    if (KEYS[e.code] === held.action) held.action = null;
  });
  addEventListener('blur', () => (held.action = null));
}
