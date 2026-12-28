/** действия настроек: применить и сохранить */
import { bindKey, resetBinds } from '../../domain/mechanics/settings';
import type { TUNING } from '../../domain/mechanics/settings';
import { save } from '../../domain/ports/saves';
import { settings } from '../../domain/state/state';
import { speaker } from '../common/speaker';
import { renderHotbarKeys } from './hotbar';

export function assignKey(code: string) {
  bindKey(code);
  renderHotbarKeys();
}

export function resetKeys() {
  resetBinds();
  renderHotbarKeys();
}

export function toggleMusic() {
  speaker.setMusic(!settings.music);
  save('music', settings.music ? 'on' : 'off');
}

export function toggleSounds() {
  speaker.setSounds(!settings.sounds);
  save('sounds', settings.sounds ? 'on' : 'off');
}

export function setMusicVolume(percent: number) {
  speaker.setMusicVolume(percent / 100);
  save('vol', percent);
}

export function setAudioShift(ms: number) {
  settings.audioShift = ms;
  save('lat', ms);
}

export function setTuning(id: (typeof TUNING)[number], value: number) {
  settings[id] = value;
  save(id, value);
}
