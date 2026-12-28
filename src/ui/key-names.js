/** названия клавиш и что на них назначено */
import { KEY_NAMES } from '../config/keys';
import { settings } from '../core/state';

/** @type {(code: string) => import('../types').Action | undefined} */
export const actionOf = code => Object.keys(settings.binds).find(a => settings.binds[a].includes(code));
export const keyName = c => KEY_NAMES[c] || c.replace(/^Key|^Digit/, '').replace('Numpad', 'Num ');
/** @type {(action: import('../types').Action) => string} */
export const keysOf = a => settings.binds[a].map(keyName).join(' / ') || 'не задано';
