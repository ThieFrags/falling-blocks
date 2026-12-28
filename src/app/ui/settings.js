/** окно настроек */
import { ACTIONS, DEFAULT_BINDS } from '../../domain/config/keys';
import { RHYTHM_MODES } from '../../domain/config/rules';
import { load, loadJson, loadNumber, save } from '../../domain/ports/saves';
import { boss, input, settings } from '../../domain/state/state';
import { suspendGame } from '../../domain/mechanics/match';
import { $, el } from '../common/dom';
import { speaker } from '../common/speaker';
import { cancelCalibration, initCalibration } from './calibration';
import { renderHotbarKeys } from './hotbar';
import { keysOf } from './key-names';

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
  speaker.setMusic(!settings.music);
  save('music', settings.music ? 'on' : 'off');
  renderToggles();
}

export function toggleSounds() {
  speaker.setSounds(!settings.sounds);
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
    v => speaker.setMusicVolume(v / 100),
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
