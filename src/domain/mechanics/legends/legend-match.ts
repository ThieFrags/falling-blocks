/** бои с легендарными боссами в «Битве» и рогалике: заставка, бой, концовка, БОСС РАШ */
import type { LegendKey } from '../../types';
import { LEGEND_INTRO_MS, LEGEND_OUTRO_MS, SINGULARITY_WON_MS } from '../../config/modes/legend-match';
import { createBattle, tickBattle } from '../../arena/legend';
import type { BattlePerks } from '../../arena/perks';
import { emit } from '../../events/events';
import { sound } from '../../ports/ports';
import { loadJson, loadNumber, save } from '../../ports/saves';
import { legend, run } from '../../state/state';
import { runLegendHpShare } from '../../rules/boss';
import { finishRunLegend } from '../run/run-boss';
import { closeLegend, startFight } from './legend-control';
import { createRunPerks } from './run-perks';
import { LEGENDS, LEGEND_ORDER } from './legend-list';

const isLegendKey = (key: unknown): key is LegendKey => LEGEND_ORDER.some(known => known === key);

export function legendWins(): LegendKey[] {
  const saved = loadJson('legend-wins');
  return Array.isArray(saved) ? saved.filter(isLegendKey) : [];
}
export const legendRushWins = () => loadNumber('legend-rush', 0);

export function startLegend() {
  sound.unlock();
  legend.isRush = legend.choice === 'rush';
  legend.round = 0;
  legend.isRun = false;
  enterLegend(legend.isRush || !legend.choice ? LEGEND_ORDER[0] : (legend.choice as LegendKey));
}

// забег позвал легенду, см. callRunLegend
export function openRunLegend() {
  if (!legend.isRun || !legend.key || legend.battle) return;
  enterLegend(legend.key, runLegendHpShare(), createRunPerks(LEGENDS[legend.key]));
}

function enterLegend(key: LegendKey, hpShare?: number, perks?: BattlePerks) {
  const logic = LEGENDS[key];
  Object.assign(legend, {
    key,
    logic,
    battle: createBattle(logic, hpShare, perks),
    stage: 'intro',
    left: LEGEND_INTRO_MS[key],
    isPaused: false,
  });
  emit('legendOpened');
}

export function tickLegend(dt: number) {
  const { logic, battle, stage } = legend;
  if (!logic || !battle || legend.isPaused || stage === 'over') return;
  if (stage === 'fight') {
    if (legend.isRun) run.calmLeft = Math.max(0, run.calmLeft - dt);
    tickBattle(logic, battle, dt);
    if (battle.status !== 'play') finishFight();
    return;
  }
  legend.left -= dt;
  if (legend.left > 0) return;
  if (stage === 'intro') startFight();
  else afterFight();
}

// победа засчитывается сразу: закрыть вкладку во время концовки не страшно
function finishFight() {
  const { battle, key } = legend,
    isWon = battle!.status === 'won';
  legend.stage = 'outro';
  legend.left = !isWon
    ? LEGEND_OUTRO_MS.lost
    : key === 'singularity'
      ? SINGULARITY_WON_MS
      : LEGEND_OUTRO_MS.won;
  if (!isWon || legend.isRun) return; // победы в забеге на карточках «Битвы» не отмечаем
  save('legend-wins', JSON.stringify([...new Set([...legendWins(), key!])]));
  if (legend.isRush && legend.round === LEGEND_ORDER.length - 1) save('legend-rush', legendRushWins() + 1);
}

function afterFight() {
  const isWon = legend.battle!.status === 'won';
  if (legend.isRun) {
    closeLegend();
    emit('legendClosed');
    finishRunLegend(isWon);
  } else if (isWon && legend.isRush && legend.round < LEGEND_ORDER.length - 1) {
    legend.round++;
    enterLegend(LEGEND_ORDER[legend.round]);
  } else legend.stage = 'over';
}
