/** битва вне забега: БОСС РАШ и отдельный босс */
import type { BossKey } from '../../types';
import { keys } from '../../common/utils';
import { RUSH_CHARGE_EVERY_BOSSES } from '../../config/modes/boss-fight';
import { DIFFICULTY_KEYS } from '../../config/shared/difficulty-levels';
import { BOSSES, BOSS_ORDER } from '../../content/bosses';
import { SOUVENIRS } from '../../content/cards';
import { MODES } from '../../content/modes';
import { emit } from '../../events/events';
import { loadNumber, save } from '../../ports/saves';
import { boss, game, legend, quiz, run, settings, tools } from '../../state/state';
import { isHardBoss } from '../../rules/boss';
import { chargeCount } from '../../rules/perks';
import { spawnPiece } from '../../engine/lock';
import { enterBoss, leaveBoss } from './boss';
import { saveRecord } from '../match/record';

// с кем драться: БОСС РАШ или отдельный босс
export function selectBossMode(mode: 'campaign' | BossKey) {
  boss.mode = mode;
  legend.choice = null;
  save('boss-mode', mode);
  game.theme = mode === 'campaign' ? MODES.boss.theme : BOSSES[mode].theme;
  emit('themeChanged');
}

// вызывается при каждой новой партии; вне битвы просто всё выключает
export function resetBoss() {
  leaveBoss();
  if (game.mode !== 'boss') return;
  boss.round = 0;
  quiz.deck = [];
  enterBoss(isHardBoss() ? (boss.mode as BossKey) : BOSS_ORDER[boss.round], afterBoss);
}

export function afterBoss() {
  if (isHardBoss()) {
    const level = DIFFICULTY_KEYS.indexOf(settings.bossLevel) + 1;
    settings.bossWins[boss.key!] = Math.max(settings.bossWins[boss.key!] || 0, level);
    save('boss-wins', JSON.stringify(settings.bossWins));
    winBattle(BOSSES[boss.key!].name + ' повержен!');
    return;
  }
  if (++boss.round === BOSS_ORDER.length) {
    boss.round = 0;
    save(
      'boss-campaign',
      Math.max(loadNumber('boss-campaign', 0), DIFFICULTY_KEYS.indexOf(settings.bossLevel) + 1),
    );
    winBattle('Все боссы повержены!');
    return;
  }
  if (boss.round % RUSH_CHARGE_EVERY_BOSSES === 0) {
    for (const id of keys(SOUVENIRS)) tools.charges[id] = chargeCount(id) + 1;
    emit('bonus', '+1 заряд каждого сувенира');
  }
  // Часы могут отмотать только ход из текущего боя.
  run.history = [];
  game.grid = game.grid.map(r => r.map(() => null));
  enterBoss(BOSS_ORDER[boss.round], afterBoss);
  spawnPiece();
}

export function winBattle(text: string) {
  boss.finished = true;
  game.state = 'over';
  saveRecord();
  emit('victory', text);
}
