/** партия: старт, пауза, конец */
import type { PackKey } from '../../types';
import { BOARD_COLUMNS, BOARD_ROWS, NEXT_PIECES } from '../../config/shared/board-size';
import { isBossKey } from '../../content/bosses';
import { PACKS } from '../../content/packs';
import { emit } from '../../events/events';
import { sound, stage } from '../../ports/ports';
import { load, save } from '../../ports/saves';
import { boss, game, input, quiz, rhythm, run, tools } from '../../state/state';
import { isBossFight } from '../../rules/boss';
import { spawnPiece } from '../../engine/lock';
import { collides, makePiece } from '../../engine/pieces';
import { resetAchievements } from './achievements';
import { leaveBoss } from '../bosses/boss';
import { resetBoss, selectBossMode } from '../bosses/campaign';
import { closeChoice } from '../rewards/choice';
import { resetPranks } from '../field/pranks';
import { closeQuiz } from '../questions/quiz';
import { saveRecord } from './record';
import { rhythmLoad, rhythmStart, rhythmStop } from '../rhythm';
import { recallPiece } from '../run/rooms';
import { finishRun, spendLife } from '../run/run-end';
import { beginRun, resetRun } from '../run/run';
import { cancelAim } from '../tools/tools';

export function resetGame() {
  stage.clear();
  emit('matchReset');
  Object.assign(game, {
    grid: Array.from({ length: BOARD_ROWS }, () => Array(BOARD_COLUMNS).fill(null)),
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
  resetPranks();
  resetAchievements('game');
  resetBoss();
  resetRun();
  game.queue = Array.from({ length: NEXT_PIECES }, makePiece);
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
  selectPack(game.pack);
  emit('menuOpened');
}

// экран перед битвой: с кем драться и с какими вопросами
export function openBattle() {
  stage.clear();
  game.state = 'idle';
  leaveBoss();
  const saved = load('boss-mode'); // в boss.mode мог остаться босс из забега
  selectBossMode(saved && isBossKey(saved) ? saved : 'campaign');
  emit('battleOpened');
}

// выбранный бой всегда с первого босса; после проигрыша startGame продолжает с того же
export function startBattle() {
  boss.round = 0;
  startGame();
}

// ступени «Подъёма» и мастерская
export function openClimb() {
  stage.clear();
  leaveBoss();
  run.active = false;
  game.state = 'idle';
  closeChoice();
  game.theme = PACKS.climb.theme;
  emit('themeChanged');
  emit('climbOpened');
}

// у битвы и «Подъёма» перед партией свой экран
export function openSelectedPack() {
  if (PACKS[game.pack].boss) openBattle();
  else if (PACKS[game.pack].climb) openClimb();
  else startGame();
}

// кнопка поверх поля: продолжить, начать заново или вернуться на свой экран
export function continueGame() {
  if (boss.finished) openBattle();
  else if (run.climb && game.state === 'over') openClimb();
  else startGame();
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
}
