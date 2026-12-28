/** меню, игра, пауза, проигрыш */
import { RHYTHM_MODES } from '../../domain/config/rules';
import { RUN_FLOORS } from '../../domain/content/cards';
import { PACKS } from '../../domain/content/packs';
import { loadNumber, save } from '../../domain/ports/saves';
import { boss, climb, game, run, settings } from '../../domain/state/state';
import { isBossFight } from '../../domain/rules/boss';
import { isRhythm } from '../../domain/rules/rhythm';
import { useFury } from '../../domain/mechanics/fury';
import { openMenu, selectPack, startGame, togglePause } from '../../domain/mechanics/match';
import { $, el } from '../common/dom';
import { drawBossSprite } from '../canvas/boss-sprites';
import { icon } from '../canvas/icons';
import { drawScene } from '../canvas/scene';
import { flashScreen } from '../effects/shows';
import { buildBossScreen, openBossScreen } from './boss-screen';
import { initChoiceScreen } from './choice-screen';
import { initClimbScreen, openClimbScreen } from './climb-screen';
import { chipRow } from './components';
import { clearMessages } from './messages';
import { renderResult, showOverlay, showScreen } from './overlay';
import { buildIcons } from './run-panel';
import { setThemeColors } from './theme';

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
