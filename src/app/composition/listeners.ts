/** кто откликается на события логики: картинка, звук, окна */
import type { Listeners } from '../../domain/events/events';
import { speaker } from '../common/speaker';
import { fx } from '../canvas/fx';
import { cellsFx, dropFx, rowsFx } from '../effects/particles';
import { flashScreen, shakeScreen } from '../effects/shows';
import { announceAchievement } from '../ui/state';
import { showJudge } from '../ui/beat-bar';
import { bossPose, renderBossPanel, showBossNumber } from '../ui/boss-panel';
import { hideChoice, showChoice } from '../ui/choice';
import { renderInventory } from '../ui/hotbar';
import { keysOf } from '../ui/key-names';
import { clearMessages, hideAimHint, showAimHint, showBonus, showMistake } from '../ui/messages';
import {
  hideQuizPanel,
  markWrongChoices,
  renderCraftQuestion,
  renderQuestion,
  showQuizPanel,
} from '../ui/quiz-panel';
import { renderRunPanel, showRunResult } from '../ui/run-panel';
import {
  renderSelectedPack,
  showGameOver,
  showGameScreen,
  showMenu,
  showPause,
  showVictory,
} from '../ui/game-screen';
import { showScreen } from '../ui/overlay';
import { applyTheme } from '../ui/theme';

export const LISTENERS: Listeners = {
  // надписи
  bonus: showBonus,
  mistake: ({ text, cells }) => showMistake(text, cells),
  judge: ({ text, good }) => showJudge(text, good),
  achievement: announceAchievement,

  // поле
  rowsCleared: rows => {
    rowsFx(rows);
    speaker.blast(rows.length);
  },
  sparks: cellsFx,
  blast: rows => speaker.blast(rows),
  pieceSlammed: ({ m, x, from, to }) => {
    dropFx(m, x, from, to);
    speaker.play('thud');
  },
  sound: cue => speaker.play(cue),

  // забег и ритм
  furyReady: () => {
    showBonus('Ярость готова: ' + keysOf('fury'));
    speaker.play('fury');
  },
  furyStarted: () => {
    flashScreen(0.5, 500);
    shakeScreen(400, 10);
    speaker.play('boom');
  },
  heartLost: () => {
    flashScreen(0.7, 600);
    speaker.play('boom');
    shakeScreen(600, 14);
  },
  rhythmDropped: () => flashScreen(0.45, 300),
  runChanged: renderRunPanel,
  runFinished: ({ won, record }) => showRunResult(won, record),
  inventoryChanged: renderInventory,

  // босс
  bossMood: mood => {
    bossPose(mood);
    speaker.voice(mood);
  },
  bossNumber: ({ text, color }) => showBossNumber(text, color),
  bossChanged: renderBossPanel,
  itemLanded: kind => speaker.item(kind),

  // вопросы, прицел, карточки
  questionAsked: ({ title, text }) => renderQuestion(title, text),
  craftAsked: renderCraftQuestion,
  hintsGiven: markWrongChoices,
  quizOpened: showQuizPanel,
  quizClosed: hideQuizPanel,
  aimStarted: showAimHint,
  aimEnded: hideAimHint,
  choiceOpened: () => {
    showChoice();
    speaker.play('click');
  },
  choiceChanged: () => {
    showChoice();
    speaker.play('click');
  },
  choiceClosed: hideChoice,

  // партия
  matchReset: () => {
    fx.particles = [];
    clearMessages();
    hideQuizPanel();
    hideAimHint();
  },
  matchStarted: showGameScreen,
  paused: showPause,
  gameOver: ({ record }) => showGameOver(record),
  victory: showVictory,
  menuOpened: showMenu,
  battleOpened: () => showScreen('boss'),
  climbOpened: () => showScreen('climb'),
  packSelected: renderSelectedPack,
  themeChanged: applyTheme,
};
