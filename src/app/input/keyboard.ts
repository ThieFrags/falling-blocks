/** клавиатура */
import type { Action, Point } from '../../domain/types';
import { keys } from '../../domain/common/utils';
import { TOOLS, isToolKey } from '../../domain/config/shared/tool-prices';
import { RISKS } from '../../domain/content/risks';
import { game, input, legend, quiz, upgrader } from '../../domain/state/state';
import { reply, submitCraft } from '../../domain/mechanics/questions/answers';
import { hideQuiz } from '../../domain/mechanics/questions/quiz';
import { feedCat } from '../../domain/mechanics/field/cat';
import { pickChoice, rerollChoice } from '../../domain/mechanics/rewards/choice';
import { closeAttempt, leaveUpgrader, pickRisk, stopSpin } from '../../domain/mechanics/rewards/upgrader';
import { pullLever } from '../../domain/mechanics/run/doors';
import { selectCraftItem } from '../../domain/mechanics/questions/craft';
import { startFury } from '../../domain/mechanics/tools/fury';
import { togglePause } from '../../domain/mechanics/match/match';
import { bindKey } from '../../domain/mechanics/match/settings';
import { pressLegend, skipLegendIntro } from '../../domain/mechanics/legends/legend-control';
import { applyLegendTool, feedLegendCat, startLegendFury } from '../../domain/mechanics/legends/souvenirs';
import { cancelAim, confirmAim, moveAim, applyTool } from '../../domain/mechanics/tools/tools';
import { actionOf } from '../ui/key-names';
import { arenaCodes } from '../ui/legends/arena-codes';
import { toggleMusic } from '../ui/settings';
import { uiState } from '../ui/state';
import { pressArenaKey, releaseArenaKey, releaseArenaKeys } from './arena-keys';
import { pressAction, releaseAction } from './autoshift';

export const digitOf = (code: string) => +(/^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1] ?? 0);

// клавиши работают по-разному в зависимости от того, что сейчас открыто
export function onKeyDown(e: KeyboardEvent) {
  if (uiState.dialog === 'settings') settingsKey(e);
  else if (uiState.dialog)
    return; // остальные окна разбираются с клавишами сами
  else if (uiState.screen === 'legend') legendKey(e);
  else if (game.state === 'quiz') quizKey(e);
  else if (game.state === 'aim') aimKey(e);
  else if (upgrader.open) upgraderKey(e);
  else if (game.state === 'choice') choiceKey(e);
  else gameKey(e);
}

export function settingsKey(e: KeyboardEvent) {
  if (!input.waitingFor || e.code === 'Tab') return;
  e.preventDefault();
  bindKey(e.code);
}

// тест: цифры 1–4 отвечают; крафт: цифры выбирают предмет, Enter крафтит
export function quizKey(e: KeyboardEvent) {
  const n = digitOf(e.code),
    enter = e.code === 'Enter' || e.code === 'NumpadEnter',
    choosing = quiz.options.length > 0;
  if (e.code === 'Escape') {
    hideQuiz();
  } else if (choosing && n >= 1 && n <= 4) {
    if (!e.repeat) reply(quiz.options[n - 1]);
  } else if (!choosing && n) selectCraftItem(n - 1);
  else if (!choosing && enter) {
    if (!e.repeat) submitCraft();
  } else if (e.code !== 'Space') return;
  e.preventDefault();
}

// прицел кирки: стрелки работают всегда, даже если движение назначено на другие клавиши
const AIM_ARROWS: Record<string, Point> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const AIM_ACTIONS: Partial<Record<Action, Point>> = { left: [-1, 0], right: [1, 0], down: [0, 1] };

// выбор области киркой
export function aimKey(e: KeyboardEvent) {
  const a = actionOf(e.code);
  const step = AIM_ARROWS[e.code] ?? (a && AIM_ACTIONS[a]);
  if (step) moveAim(...step);
  else if (e.code === 'Enter' || e.code === 'Space' || a === 'drop') {
    if (!e.repeat) confirmAim();
  } else if (e.code === 'Escape' || a === 'pick') cancelAim();
  else return;
  e.preventDefault();
}

// карточки: цифра выбирает, R меняет набор
export function choiceKey(e: KeyboardEvent) {
  const n = digitOf(e.code);
  if (e.repeat) return;
  if (n) pickChoice(n - 1);
  else if (e.code === 'KeyR') rerollChoice();
  else return;
  e.preventDefault();
}

// UPGRADER: Enter запускает стрелку, останавливает её и закрывает итог; пробел нажимает выбранную кнопку
function upgraderKey(e: KeyboardEvent) {
  const isEnter = e.code === 'Enter' || e.code === 'NumpadEnter';
  if (e.repeat) {
    if (isEnter) e.preventDefault();
    return;
  }
  const stage = upgrader.open?.attempt?.stage;
  if (stage === 'spin' && (isEnter || e.code === 'Space' || e.code === 'Escape')) stopSpin();
  else if (isEnter && stage === 'done') closeAttempt();
  else if (isEnter) pullLever();
  else if (e.code === 'Escape' && !stage) leaveUpgrader();
  else if (/^(Digit|Numpad)[1-3]$/.test(e.code)) pickRisk(keys(RISKS)[Number(e.code.at(-1)) - 1]);
  else return;
  e.preventDefault();
}

const SOUVENIR_ACTIONS = [...keys(TOOLS), 'fish', 'fury'] as const;
const INTRO_KEYS = ['Space', 'Enter', 'NumpadEnter', 'Escape'];

// бой с легендарным боссом: заставку пропускаем, остальное решает арена
function legendKey(e: KeyboardEvent) {
  const { logic, stage, isPaused } = legend;
  if (!logic) return;
  const isKeyOf = (action: Action) => arenaCodes(action, logic).includes(e.code);
  if (stage === 'intro' && !isPaused && INTRO_KEYS.includes(e.code)) {
    e.preventDefault();
    if (!e.repeat) skipLegendIntro();
  } else if (isKeyOf('music') || isKeyOf('pause')) {
    e.preventDefault();
    if (!e.repeat) (isKeyOf('pause') ? togglePause : toggleMusic)();
  } else if (stage === 'fight' && !isPaused && legend.isRun && pressSouvenir(e, isKeyOf)) return;
  else if (stage === 'fight' && !isPaused) pressArenaKey(e, logic, pressLegend);
}

// сувениры, рыба и ярость; true: клавиша была их
function pressSouvenir(e: KeyboardEvent, isKeyOf: (action: Action) => boolean) {
  const action = SOUVENIR_ACTIONS.find(isKeyOf);
  if (!action) return false;
  e.preventDefault();
  if (e.repeat) return true;
  if (action === 'fish') feedLegendCat();
  else if (action === 'fury') startLegendFury();
  else applyLegendTool(action);
  return true;
}

export function gameKey(e: KeyboardEvent) {
  const a = actionOf(e.code);
  if (!a || !(['play', 'pause'].includes(game.state) || a === 'music')) return;
  if (a === 'music') {
    if (!e.repeat) toggleMusic();
    return;
  }
  if (game.state === 'pause' && a !== 'pause') return;
  e.preventDefault();
  if (e.repeat) return; // повтор делаем сами, см. autoshift
  if (a === 'pause') togglePause();
  else if (isToolKey(a)) applyTool(a, false, e.timeStamp);
  else if (a === 'fish') feedCat();
  else if (a === 'fury') startFury();
  else pressAction(a, e.timeStamp);
}

export function initKeyboard() {
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', e => {
    releaseAction(actionOf(e.code));
    releaseArenaKey(e.code);
  });
  addEventListener('blur', () => {
    releaseArenaKeys();
    input.dirs = [];
    input.soft = false;
  });
}
