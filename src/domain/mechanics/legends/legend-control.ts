/** клавиши, пауза и выход из боя с легендарным боссом: без самих боссов, их код грузится позже меню */
import { type ArenaAction, act } from '../../arena/legend';
import type { LegendKey } from '../../types';
import { emit } from '../../events/events';
import { game, legend } from '../../state/state';

// когда бой уже решён, останавливать нечего
const canPause = () => legend.battle !== null && legend.stage !== 'over';

export function setLegendPause(isPaused: boolean) {
  if (canPause()) legend.isPaused = isPaused;
}
export const toggleLegendPause = () => setLegendPause(!legend.isPaused);

export const closeLegend = () =>
  void Object.assign(legend, {
    key: null,
    logic: null,
    battle: null,
    stage: 'over',
    isPaused: false,
    isRun: false,
  });

// Бой на этаже рогалика. Сам босс мог ещё не загрузиться: бой создаст openRunLegend, когда код будет на месте
export function callRunLegend(key: LegendKey) {
  closeLegend();
  Object.assign(legend, { key, isRush: false, round: 0, isRun: true });
}

export function skipLegendIntro() {
  if (legend.stage === 'intro' && !legend.isPaused) startFight();
}
// left остаётся: по нему звук узнаёт, что заставку не досмотрели
export const startFight = () => void (legend.stage = 'fight');

export function pressLegend(action: ArenaAction, isRepeat = false) {
  const { logic, battle, stage, isPaused } = legend;
  if (logic && battle && stage === 'fight' && !isPaused) act(logic, battle, action, isRepeat);
}

export function selectLegend(choice: 'rush' | LegendKey) {
  legend.choice = choice;
  game.theme = 'tower';
  emit('themeChanged');
}
