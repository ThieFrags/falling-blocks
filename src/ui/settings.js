/** окно настроек */
import { DEFAULT_BINDS, KEY_NAMES, ACTIONS } from '../config/keys';
import { settings, boss, input } from '../core/state';
import { loadNumber, loadJson, load, save } from '../core/storage';
import { $, el } from '../core/utils';
import { renderHotbarKeys } from './hotbar';
import { setMusic, setSounds, setMusicVolume } from '../audio/player';
import { suspendGame } from '../engine/game';
import { RHYTHM_MODES } from '../config/rules';
import { initCalibration, cancelCalibration } from './calibration';

// ползунки вкладки «Точность»: ключ в settings, как показать значение
export const milliseconds = v => v + ' мс';
export const TUNING = {
  das: milliseconds,
  arr: milliseconds,
  sdf: v => (v > 40 ? '∞' : '×' + v),
  dcd: milliseconds,
};

// новым действиям не отдаём клавиши, которые игрок уже занял
export function mergeBinds(saved) {
  const taken = Object.values(saved || {}).flat();
  return Object.fromEntries(
    Object.keys(DEFAULT_BINDS).map(a => [
      a,
      Array.isArray(saved?.[a]) ? [...saved[a]] : DEFAULT_BINDS[a].filter(c => !taken.includes(c)),
    ]),
  );
}

/** @type {(code: string) => import('../types').Action | undefined} */
export const actionOf = code => Object.keys(settings.binds).find(a => settings.binds[a].includes(code));
export const keyName = c => KEY_NAMES[c] || c.replace(/^Key|^Digit/, '').replace('Numpad', 'Num ');
/** @type {(action: import('../types').Action) => string} */
export const keysOf = a => settings.binds[a].map(keyName).join(' / ') || 'не задано';

export function loadSettings() {
  settings.musicVolume = loadNumber('vol', 50) / 100;
  settings.audioShift = loadNumber('lat', 0);
  for (const id in TUNING) settings[id] = loadNumber(id, settings[id]);
  settings.binds = mergeBinds(loadJson('keys'));
  settings.music = load('music') !== 'off';
  settings.sounds = load('sounds') !== 'off';
  settings.rhythmMode = load('rhythm-mode') in RHYTHM_MODES ? load('rhythm-mode') : settings.rhythmMode;
  settings.bossQuiz = load('boss-quiz') || settings.bossQuiz;
  settings.bossLevel = load('boss-level') || settings.bossLevel;
  // раньше победы хранились списком, без сложности
  const wins = loadJson('boss-wins') || {};
  settings.bossWins = Array.isArray(wins) ? Object.fromEntries(wins.map(k => [k, 2])) : wins;
  boss.mode = load('boss-mode') || boss.mode;
}

export function renderBinds() {
  const box = $('binds');
  if (!box.children.length)
    for (const a in ACTIONS) {
      const b = el('button');
      b.type = 'button';
      b.id = 'key-' + a;
      b.onclick = () => {
        input.waitingFor = a;
        renderBinds();
      };
      box.append(el('span', '', ACTIONS[a]), b);
    }
  for (const a in ACTIONS) {
    const waiting = input.waitingFor === a;
    $('key-' + a).textContent = waiting ? 'Нажмите…' : keysOf(a);
    $('key-' + a).classList.toggle('waiting', waiting);
  }
  renderHotbarKeys();
}

export function saveBinds() {
  save('keys', JSON.stringify(settings.binds));
  renderBinds();
}

// клавиша, которую нажали в ответ на «Нажмите…»; Esc отменяет
export function assignKey(code) {
  if (code && code !== 'Escape') {
    for (const a in settings.binds) settings.binds[a] = settings.binds[a].filter(c => c !== code); // одна клавиша на одно действие
    settings.binds[input.waitingFor] = [code];
  }
  input.waitingFor = null;
  saveBinds();
}

export function renderToggles() {
  for (const [id, on] of [
    ['music', settings.music],
    ['sfx', settings.sounds],
  ]) {
    $(id).setAttribute('aria-checked', on);
    $(id).lastElementChild.textContent = on ? 'вкл' : 'выкл';
  }
}

export function toggleMusic() {
  setMusic(!settings.music);
  save('music', settings.music ? 'on' : 'off');
  renderToggles();
}

export function toggleSounds() {
  setSounds(!settings.sounds);
  save('sounds', settings.sounds ? 'on' : 'off');
  renderToggles();
}

// связать ползунок с настройкой: показать, применить и сохранить
export function bindSlider(id, value, format, apply) {
  const slider = $(id),
    show = v => ($(id + 'Out').textContent = format(v));
  slider.value = value;
  show(value);
  slider.oninput = () => {
    show(+slider.value);
    apply(+slider.value);
    save(id, slider.value);
  };
  slider.onchange = () => slider.blur(); // чтобы стрелки снова управляли игрой
}

export function selectTab(name) {
  for (const tab of $('tabs').children) {
    const on = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', on);
    $('tab-' + tab.dataset.tab).hidden = !on;
  }
}

export function initSettings() {
  renderBinds();
  renderToggles();
  bindSlider(
    'vol',
    Math.round(settings.musicVolume * 100),
    v => v + '%',
    v => setMusicVolume(v / 100),
  );
  bindSlider('lat', settings.audioShift, milliseconds, v => (settings.audioShift = v));
  initCalibration(delay => {
    $('lat').value = delay;
    $('lat').oninput();
  });
  for (const id in TUNING) bindSlider(id, settings[id], TUNING[id], v => (settings[id] = v));
  for (const tab of $('tabs').children) tab.onclick = () => selectTab(tab.dataset.tab);
  selectTab('keys');
  $('music').onclick = toggleMusic;
  $('sfx').onclick = toggleSounds;
  $('resetKeys').onclick = () => {
    settings.binds = mergeBinds();
    input.waitingFor = null;
    saveBinds();
  };
  $('open').onclick = () => {
    suspendGame();
    $('settings').showModal();
  };
  $('close').onclick = () => $('settings').close();
  $('settings').addEventListener('close', () => {
    cancelCalibration();
    input.waitingFor = null;
    renderBinds();
    document.activeElement.blur();
  });
  $('settings').addEventListener('cancel', e => {
    if (input.waitingFor) e.preventDefault();
  });
}
