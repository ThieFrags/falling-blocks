/** кто откликается на события логики: картинка, звук, окна */
import type { Listeners, SoundCue } from '../core/events';
import { fx, game } from '../core/state';
import { bossVoice, deflectSound, itemSound, winSound } from '../audio/boss-tracks';
import {
  bigBoom,
  blast,
  clickSound,
  doomSound,
  furySound,
  magnetSound,
  meow,
  prankSound,
  thud,
} from '../audio/effects';
import { cellsFx, dropFx, rowsFx } from '../fx/particles';
import { flashScreen, shakeScreen } from '../fx/shows';
import { announceAchievement } from '../ui/achievements';
import { showJudge } from '../ui/beat-bar';
import { bossPose, renderBossPanel, showBossNumber } from '../ui/boss-panel';
import { hideChoice, renderChoice, showChoice } from '../ui/choice-screen';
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
} from '../ui/screens';
import { applyTheme } from '../ui/theme';

const SOUNDS: Record<SoundCue, () => void> = {
  thud,
  boom: bigBoom,
  doom: doomSound,
  prank: prankSound,
  deflect: deflectSound,
  win: winSound,
  magnet: magnetSound,
  hiss: () => meow(true),
  purr: () => meow(false),
  click: () => clickSound(false),
  pick: () => clickSound(true),
};

export const LISTENERS: Listeners = {
  // надписи
  bonus: showBonus,
  mistake: ({ text, cells }) => showMistake(text, cells),
  judge: ({ text, good }) => showJudge(text, good),
  achievement: announceAchievement,

  // поле
  rowsCleared: rows => {
    rowsFx(rows);
    blast(rows.length);
  },
  sparks: cellsFx,
  blast: blast,
  pieceSlammed: ({ m, x, from, to }) => {
    dropFx(m, x, from, to);
    thud();
  },
  sound: cue => SOUNDS[cue](),

  // забег и ритм
  furyReady: () => {
    showBonus('Ярость готова: ' + keysOf('fury'));
    furySound();
  },
  furyStarted: () => {
    flashScreen(0.5, 500);
    shakeScreen(400, 10);
    bigBoom();
  },
  heartLost: () => {
    flashScreen(0.7, 600);
    bigBoom();
    shakeScreen(600, 14);
  },
  rhythmDropped: () => flashScreen(0.45, 300),
  runChanged: renderRunPanel,
  runFinished: ({ won, record }) => showRunResult(won, record),
  inventoryChanged: renderInventory,

  // босс
  bossMood: mood => {
    bossPose(mood);
    bossVoice(mood);
  },
  bossNumber: ({ text, color }) => showBossNumber(text, color),
  bossChanged: renderBossPanel,
  itemLanded: itemSound,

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
    clickSound(false);
  },
  choiceChanged: () => {
    renderChoice();
    clickSound(false);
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
  packSelected: renderSelectedPack,
  themeChanged: () => applyTheme(game.theme),
};
