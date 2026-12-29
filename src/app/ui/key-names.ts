/** названия клавиш и что на них назначено */
import type { Action } from '../../domain/types';
import { keys } from '../../domain/common/utils';
import { KEY_NAMES } from '../../domain/config/shared/keyboard-keys';
import { settings } from '../../domain/state/state';

const NAMES: Record<string, string> = KEY_NAMES;

export const actionOf = (code: string) => keys(settings.binds).find(a => settings.binds[a].includes(code));
export const keyName = (code: string) =>
  NAMES[code] || code.replace(/^Key|^Digit/, '').replace('Numpad', 'Num ');
export const keysOf = (action: Action) => settings.binds[action].map(keyName).join(' / ') || 'не задано';
