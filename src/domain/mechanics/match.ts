/** партия: старт, пауза, конец */
import type { PackKey } from '../types';
import { PACKS } from '../content/packs';
import { emit } from '../events/events';
import { sound, stage } from '../ports/ports';
import { save } from '../ports/saves';
import { boss, game, input, quiz, rhythm, run, tools } from '../state/state';
import { isBossFight } from '../rules/boss';
import { spawnPiece } from '../engine/lock';
import { collides, makePiece } from '../engine/pieces';
import { resetAchievements } from './achievements';
import { leaveBoss } from './boss';
import { resetBoss } from './campaign';
import { closeChoice } from './choice';
import { resetPranks } from './pranks';
import { closeQuiz } from './quiz';
import { saveRecord } from './record';
import { rhythmLoad, rhythmStart, rhythmStop } from './rhythm';
import { recallPiece } from './rooms';
import { finishRun, spendLife } from './run-end';
import { beginRun, resetRun } from './run';
import { cancelAim } from './tools';

export function resetGame() {
  stage.clear();
  emit('matchReset');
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
  boss.numbers = [];
  emit('inventoryChanged');
  resetPranks();
  resetAchievements('game');
  resetBoss();
  resetRun();
  game.queue = Array.from({ length: 5 }, makePiece);
  spawnPiece();
}

export function startGame() {
  sound.unlock();
  let fresh = false;
  if (game.state !== 'pause') {
    sound.setTrack(PACKS[game.pack].track); // музыка с начала
    game.state = 'play';
    resetGame();
    fresh = true;
  }
  game.state = 'play';
  emit('matchStarted');
  rhythmStart();
  if (fresh && run.active) beginRun();
}

export function gameOver() {
  if (boss.dying) return; // босс уже повержен, поле сейчас очистится
  if (spendLife()) {
    if (collides(game.piece.m, game.piece.x, game.piece.y)) recallPiece();
    return;
  }
  if (run.active) {
    if (isBossFight()) emit('bossMood', 'laugh');
    finishRun(false);
    return;
  }
  game.state = 'over';
  rhythmStop();
  emit('sound', 'doom');
  emit('quizClosed');
  boss.items = [];
  if (isBossFight()) emit('bossMood', 'laugh');
  emit('gameOver', { record: saveRecord() });
}

export function togglePause() {
  if (game.state === 'play') {
    game.state = 'pause';
    rhythmStop();
    emit('paused');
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
  stage.clear();
  game.state = 'idle';
  leaveBoss();
  run.active = false;
  closeChoice();
  emit('bossChanged');
  emit('runChanged');
  emit('inventoryChanged');
  selectPack(game.pack);
  emit('menuOpened');
}

export function selectPack(key: PackKey) {
  const pack = PACKS[key];
  game.pack = key;
  quiz.enabled = !!pack.pool;
  quiz.deck = [];
  sound.setTrack(pack.track);
  if (pack.rhythm) rhythmLoad();
  save('pack', key);
  game.theme = pack.theme;
  emit('themeChanged');
  emit('packSelected');
}
