/** меню, игра, пауза, проигрыш */
import { PACKS } from '../data/packs';
import { el, $ } from '../core/utils';
import { setThemeColors } from './theme';
import { drawScene } from '../render/scene';
import { selectPack, startGame, openMenu, togglePause } from '../engine/game';
import { drawBossSprite } from '../render/boss-sprites';
import { game, climb, run, boss, settings } from '../core/state';
import { isRhythm } from '../features/rhythm';
import { loadNumber, save } from '../core/storage';
import { RHYTHM_MODES } from '../config/rules';
import { chipRow } from './components';
import { RUN_FLOORS } from '../data/cards';
import { clearMessages } from './messages';
import { buildIcons } from './run-panel';
import { isBossFight } from '../features/boss';
import { flashScreen } from '../fx/shows';
import { icon } from '../render/icons';
import { buildBossScreen, openBossScreen } from './boss-screen';
import { initClimbScreen, openClimbScreen } from './climb-screen';
import { initChoiceScreen } from './choice-screen';
import { useFury } from '../features/fury';

// Экраны: меню с паками, игра, пауза и проигрыш поверх поля.
export function buildMenu() {
  for (const [key, p] of Object.entries(PACKS)) {
    const card = el('button', 'pack'),
      view = el('canvas', 'pack-view'),
      stars = p.stars > 5 ? '★★★★★+' : '★'.repeat(p.stars) + '☆'.repeat(5 - p.stars);
    card.type = 'button';
    card.dataset.pack = key;
    setThemeColors(p.theme, card);
    drawScene(view, 96, 44, p.theme);
    if (p.boss) drawBossCrowd(view);
    card.append(
      view,
      el('strong', '', p.name),
      el('span', 'pack-info', p.info),
      el('span', 'stars', p.stars ? stars : 'разминка'),
      el('span', 'pack-music', '♪ ' + p.music),
    );
    card.onclick = () => selectPack(key);
    $('packs').append(card);
  }
}

// боссы на карточке битвы
export function drawBossCrowd(view) {
  const c = view.getContext('2d'),
    sprite = el('canvas');
  for (const [look, x] of [
    ['octopus', -16],
    ['king', 56],
    ['clown', 20],
  ]) {
    drawBossSprite(sprite, look, 900);
    c.drawImage(sprite, x, 0);
  }
}

export function renderSelectedPack() {
  for (const card of $('packs').children) card.setAttribute('aria-pressed', card.dataset.pack === game.pack);
  $('packName').textContent = PACKS[game.pack].name;
  document.body.classList.toggle('rhythm', isRhythm());
  $('beatbox').hidden = !isRhythm();
  $('rhythmMode').hidden = !isRhythm();
  $('board').classList.remove('onbeat');
}

// мягкий ритм или хардкор: выбор под паками, виден только у ритм-паков
export function buildRhythmModes() {
  const about = () => ($('rhythmModeText').textContent = RHYTHM_MODES[settings.rhythmMode].text);
  const options = Object.entries(RHYTHM_MODES).map(([key, mode]) => [key, mode.name]);
  chipRow($('rhythmModeList'), 'rhythm-mode', options, settings.rhythmMode, key => {
    settings.rhythmMode = key;
    save('rhythm-mode', key);
    about();
  });
  about();
}

// лучший этаж на карточке рогалика, ступень и осколки на карточке «Подъёма»
export function renderRunBest() {
  const best = loadNumber('run-best', 0),
    info = document.querySelector('[data-pack=rogue] .pack-info');
  info.textContent =
    best > RUN_FLOORS ? 'забег пройден!' : best ? `лучший этаж: ${best} из ${RUN_FLOORS}` : PACKS.rogue.info;
  if (climb.best || climb.shards)
    document.querySelector('[data-pack=climb] .pack-info').textContent =
      `ступень ${climb.open}, осколков: ${climb.shards}`;
}

export function showScreen(name) {
  document.body.dataset.screen = name;
  $('menuScreen').hidden = name !== 'menu';
  $('bossScreen').hidden = name !== 'boss';
  $('climbScreen').hidden = name !== 'climb';
  $('gameScreen').hidden = name !== 'game';
  $('pause').hidden = name !== 'game';
  $('over').hidden = true;
}

export function showMenu() {
  clearMessages();
  $('menuBest').textContent = game.best ? 'Рекорд ' + game.best.toLocaleString('ru') : '';
  renderRunBest();
  showScreen('menu');
}

export function showGameScreen() {
  showScreen('game');
  document.activeElement.blur();
}

// окно поверх поля: пауза или проигрыш
export function showOverlay(text, button, dead, won) {
  $('msg').textContent = text;
  $('pauseBuild').hidden = true;
  $('start').textContent = button;
  $('over').classList.toggle('dead', dead);
  $('over').classList.toggle('won', !!won);
  $('skull').hidden = !dead;
  $('result').hidden = !dead && !won;
  $('over').hidden = false;
}

export function showPause() {
  showOverlay('Пауза', 'Продолжить', false);
  if (run.active) $('pauseBuild').replaceChildren(...buildIcons());
  $('pauseBuild').hidden = !run.active;
}

export function showGameOver(record) {
  const fight = isBossFight();
  showOverlay(fight ? 'Босс победил' : 'Игра окончена', 'Ещё раз', true);
  renderResult(
    {
      Счёт: game.score.toLocaleString('ru'),
      Линии: game.lines,
      ...(fight ? { 'У босса осталось': boss.hp } : { Уровень: game.level }),
    },
    record,
  );
  flashScreen(0.85, 700); // одна красная вспышка
}

export function showVictory(text) {
  showOverlay(text, 'К выбору боссов', false, true);
  renderResult({ Счёт: game.score.toLocaleString('ru'), Линии: game.lines }, false);
}

export function renderResult(rows, record) {
  $('result').textContent = '';
  for (const [name, value] of Object.entries(rows)) {
    const row = el('div');
    row.append(el('dt', '', name), el('dd', '', value));
    $('result').append(row);
  }
  if (record) $('result').append(el('div', 'record', 'Новый рекорд!'));
}

export function initScreens() {
  buildMenu();
  buildRhythmModes();
  $('skull').append(icon('skull'));
  buildBossScreen();
  initClimbScreen();
  initChoiceScreen();
  $('furyPanel').onclick = () => {
    useFury();
    document.activeElement.blur();
  };
  $('play').onclick = () =>
    PACKS[game.pack].boss ? openBossScreen() : PACKS[game.pack].climb ? openClimbScreen() : startGame();
  $('start').onclick = () =>
    boss.finished ? openBossScreen() : run.climb && game.state === 'over' ? openClimbScreen() : startGame();
  $('menu').onclick = openMenu;
  $('pause').onclick = () => {
    togglePause();
    document.activeElement.blur();
  };
}
