/** Близнецы: клавиши. До отправки фигура ждёт в центре, пара слушается сразу двумя */
import { emit } from '../../../arena/battle';
import { opposite } from '../../../arena/direction';
import { advance, landingOf, rotate } from '../../../arena/flight';
import { type ArenaAction, type Legend, lockFlyer, slam, steerFlyer } from '../../../arena/legend';
import { aimed } from '../../../arena/mechanics/center-launch';
import {
  type Pair,
  lockPartner,
  refreshClock,
  shiftPair,
  turnPair,
} from '../../../arena/mechanics/mirror-pair';
import type { Side } from '../../../arena/mechanics/split-field';
import { type TwinsBattle, favouriteOf } from './twins-battle';

export function send(battle: TwinsBattle, side: Side) {
  Object.assign(battle.flyer!, aimed(battle.flyer!, side));
  battle.wait = null;
  emit(battle, { kind: 'sent', side });
}

// true: клавиша обработана здесь; остальное (Hold, обычный полёт) делает арена
export function control(
  legend: Legend<TwinsBattle>,
  battle: TwinsBattle,
  action: ArenaAction,
  isRepeat: boolean,
) {
  if (!battle.flyer) return true;
  if (battle.wait) return controlWaiting(legend, battle, action, isRepeat);
  if (battle.partner) return controlPair(legend, battle, action, isRepeat);
  return controlFlight(battle, action, isRepeat);
}

function controlWaiting(
  legend: Legend<TwinsBattle>,
  battle: TwinsBattle,
  action: ArenaAction,
  isRepeat: boolean,
) {
  if (action === 'up' || action === 'down') {
    // стрелку могли держать с прошлого хода: новую фигуру это отправлять не должно
    if (!isRepeat) send(battle, action);
    return true;
  }
  if (action === 'drop') {
    if (isRepeat) return true;
    send(battle, favouriteOf(battle));
    slam(legend, battle);
    return true;
  }
  if (action === 'hold') return false;
  steerFlyer(battle.field, battle.flyer!, action, isRepeat);
  return true;
}

const TURN_OF = { cw: 1, ccw: -1, half: 2 } as const;
const isTurn = (action: ArenaAction): action is keyof typeof TURN_OF => action in TURN_OF;

function controlPair(
  legend: Legend<TwinsBattle>,
  battle: TwinsBattle,
  action: ArenaAction,
  isRepeat: boolean,
) {
  const { field } = battle,
    partner = battle.partner!,
    pair: Pair = { up: partner.flyer, down: battle.flyer! };
  const refresh = () => [battle, partner].forEach(refreshClock);
  if (action === 'left' || action === 'right') {
    const step = action === 'left' ? -1 : 1,
      sides = shiftPair(field, pair, step);
    if (!sides.length) refresh();
    else if (!isRepeat) emit(battle, { kind: 'blocked', sides, step });
  } else if (action === 'up') {
    // уже на опоре: укладываем сразу, чтобы вторая освободилась без ожидания
    if (!advance(field, pair.up)) settlePartner(battle);
  } else if (action === 'down') {
    if (!advance(field, pair.down)) lockFlyer(legend, battle);
  } else if (action === 'hold') return false;
  else if (isRepeat) return true;
  else if (action === 'drop') {
    const from = { ...pair.up };
    Object.assign(pair.up, landingOf(field, pair.up));
    emit(battle, { kind: 'slammed', from, to: { ...pair.up } });
    settlePartner(battle);
    slam(legend, battle);
  } else if (isTurn(action) && turnPair(field, pair, TURN_OF[action])) refresh();
  return true;
}

export function settlePartner(battle: TwinsBattle) {
  lockPartner(battle, battle.partner!);
  battle.partner = null;
  battle.moves++;
}

// Отправленную назад не вернуть, поэтому стрелка навстречу ничего не делает. Оставшаяся из пары
// вращается в ту же сторону, что и до посадки первой: иначе X посреди хода менял бы смысл
function controlFlight(battle: TwinsBattle, action: ArenaAction, isRepeat: boolean) {
  const flyer = battle.flyer!;
  if (action === opposite(flyer.dir)) return true;
  if (!battle.isPair) return false;
  if (action === 'hold') return true;
  if (flyer.dir === 'up' || (action !== 'cw' && action !== 'ccw')) return false;
  if (!isRepeat && rotate(battle.field, flyer, action === 'cw' ? -1 : 1)) refreshClock(battle);
  return true;
}
