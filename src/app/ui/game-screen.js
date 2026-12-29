/** поле, пауза, проигрыш */
import { PACKS } from '../../domain/content/packs';
import { boss, game, run } from '../../domain/state/state';
import { isBossFight } from '../../domain/rules/boss';
import { isRhythm } from '../../domain/rules/rhythm';
import { useFury } from '../../domain/mechanics/fury';
import { openBattle, openClimb, openMenu, startGame, togglePause } from '../../domain/mechanics/match';
import { $ } from '../common/dom';
import { icon } from '../canvas/icons';
import { flashScreen } from '../effects/shows';
import { clearMessages } from './messages';
import { renderResult, showOverlay, showScreen } from './overlay';
import { buildIcons } from './run-panel';

// название пака и полоса ритма; карточки паков в меню обновляются сами
export function renderSelectedPack() {
  $('packName').textContent = PACKS[game.pack].name;
  document.body.classList.toggle('rhythm', isRhythm());
  $('beatbox').hidden = !isRhythm();
  $('board').classList.remove('onbeat');
}

export function showMenu() {
  clearMessages();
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

export function initGameScreen() {
  $('skull').append(icon('skull'));
  $('furyPanel').onclick = () => {
    useFury();
    document.activeElement.blur();
  };
  $('start').onclick = () =>
    boss.finished ? openBattle() : run.climb && game.state === 'over' ? openClimb() : startGame();
  $('menu').onclick = openMenu;
  $('pause').onclick = () => {
    togglePause();
    document.activeElement.blur();
  };
}
