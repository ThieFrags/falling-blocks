/** партия: старт, пауза, конец, действия игрока */
import type { Action, PackKey } from '../types';
import { clearShows } from '../fx/shows';
import { clearMessages, hideAimHint } from '../ui/messages';
import { hideQuizPanel } from '../ui/quiz-panel';
import { game, quiz, tools, rhythm, fx, boss, audio, run, input } from '../core/state';
import { renderInventory } from '../ui/hotbar';
import { resetPranks } from '../features/pranks';
import { resetAchievements } from '../features/achievements';
import { resetBoss, isBossFight, leaveBoss } from '../features/boss';
import { resetRun, beginRun, spendLife, recallPiece, finishRun } from '../features/run';
import { makePiece, collides, movePiece, rotatePiece, rotate180, holdPiece } from './pieces';
import { spawnPiece, stepDown, slamPiece } from './board';
import { initAudio } from '../audio/synth';
import { showGameScreen, showGameOver, showPause, showMenu, renderSelectedPack } from '../ui/screens';
import { rhythmLoad, rhythmStart, rhythmStop, isRhythm } from '../features/rhythm';
import { drawGame } from '../render/board';
import { bossVoice } from '../audio/boss-tracks';
import { doomSound } from '../audio/effects';
import { save } from '../core/storage';
import { closeQuiz, isLocked, openQuiz } from '../features/quiz';
import { cancelAim, useTool } from '../features/tools';
import { hideChoice } from '../ui/choice-screen';
import { renderBossPanel } from '../ui/boss-panel';
import { renderRunPanel } from '../ui/run-panel';
import { PACKS } from '../data/packs';
import { applyTheme } from '../ui/theme';
import { isToolKey } from '../config/rules';
import { fallStep } from './landing';

export function resetGame() {
  clearShows();
  clearMessages();
  hideQuizPanel();
  hideAimHint();
  Object.assign(game, {
    grid: Array.from({ length: 20 }, () => Array(10).fill(null)),
    score: 0,
    lines: 0,
    level: 1,
    baseLevel: 1,
    levelFrom: 0,
    fallTime: 0,
    bag: [],
    held: null,
    rainbowDry: 0,
    pieces: 0,
    combo: 0,
    dryMoves: 0,
    cleared: 0,
  });
  Object.assign(quiz, { streak: 0, slowLeft: 0, dry: 0 });
  Object.assign(tools, { aim: null, stock: { S: 0, I: 0, Y: 0 }, bag: [] });
  Object.assign(rhythm, { combo: 0, misses: 0, bar: 0, pos: null });
  fx.particles = [];
  boss.numbers = [];
  renderInventory();
  resetPranks();
  resetAchievements('game');
  resetBoss();
  resetRun();
  game.queue = Array.from({ length: 5 }, makePiece);
  spawnPiece();
}

export function startGame() {
  initAudio();
  let fresh = false;
  if (game.state !== 'pause') {
    audio.step = 0;
    game.state = 'play';
    resetGame();
    fresh = true;
  }
  game.state = 'play';
  showGameScreen();
  rhythmStart();
  drawGame();
  if (fresh && run.active) beginRun();
}

export function gameOver() {
  if (boss.dying) return; // босс уже повержен, поле сейчас очистится
  if (spendLife()) {
    if (collides(game.piece.m, game.piece.x, game.piece.y)) recallPiece();
    return;
  }
  if (run.active) {
    if (isBossFight()) bossVoice('laugh');
    finishRun(false);
    return;
  }
  game.state = 'over';
  rhythmStop();
  doomSound();
  hideQuizPanel();
  boss.items = [];
  if (isBossFight()) bossVoice('laugh');
  showGameOver(saveRecord());
}

// true, если это новый рекорд
export function saveRecord() {
  if (game.score <= game.best) return false;
  game.best = game.score;
  save('best', game.best);
  return true;
}

export function togglePause() {
  if (game.state === 'play') {
    game.state = 'pause';
    rhythmStop();
    showPause();
  } else if (game.state === 'pause') startGame();
}

// окно или скрытая вкладка: закрыть всё, что ждёт игрока, и встать на паузу
export function suspendGame() {
  if (game.state === 'quiz' && !run.trivia) closeQuiz();
  if (game.state === 'aim') cancelAim();
  if (game.state === 'play') togglePause();
  input.dirs = [];
  input.soft = false;
}

export function openMenu() {
  rhythmStop();
  clearShows();
  game.state = 'idle';
  leaveBoss();
  run.active = false;
  hideChoice();
  renderBossPanel();
  renderRunPanel();
  renderInventory();
  selectPack(game.pack);
  showMenu();
  drawGame();
}

export function selectPack(key: PackKey) {
  const pack = PACKS[key];
  game.pack = key;
  quiz.enabled = !!pack.pool;
  quiz.deck = [];
  audio.track = pack.track;
  audio.step = 0;
  if (pack.rhythm) rhythmLoad();
  save('pack', key);
  applyTheme(pack.theme);
  renderSelectedPack();
}

// одно действие игрока: из клавиатуры или после верного ответа
export function performAction(a: Action) {
  if (game.state !== 'play' || boss.dying) return;
  // пока на фигуре замок: ни повернуть, ни уронить, ни отложить без ответа
  if (isLocked() && ['rot', 'ccw', 'half', 'drop', 'down', 'hold'].includes(a)) {
    openQuiz(a);
    return;
  }
  if (isToolKey(a)) {
    useTool(a, true);
    return;
  }
  if (a === 'left') movePiece(-1);
  else if (a === 'right') movePiece(1);
  else if (a === 'rot') rotatePiece(1);
  else if (a === 'ccw') rotatePiece(-1);
  else if (a === 'half') rotate180();
  else if (a === 'hold') holdPiece();
  else if (a === 'down') {
    if (isRhythm() ? stepDown() : fallStep()) game.score++; // фиксирует время на опоре или бит, а не ↓
    game.fallTime = 0;
  } else if (a === 'drop') slamPiece(2);
  drawGame();
}
