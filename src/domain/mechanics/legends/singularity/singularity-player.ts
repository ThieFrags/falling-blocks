/** Сингулярность: приёмы игрока. Разрядка граней, поворот входа и спасение поворотом */
import { SINGULARITY } from '../../../config/modes/legend-singularity';
import { after, emit, hit } from '../../../arena/battle';
import { turnDirection } from '../../../arena/direction';
import type { ArenaAction } from '../../../arena/legend';
import { takeRescue } from '../../../arena/mechanics/entry-rescue';
import { emptyFaces, readyFaces } from '../../../arena/mechanics/ready-faces';
import { canEnter, turnEntry } from '../../../arena/mechanics/turn-charge';
import { busyCells, cellsOf, faceMiddle, giveMarks, settle } from './singularity-damage';
import type { Quarter, SingularityBattle } from './singularity-state';

const { damage, ms } = SINGULARITY;
const QUARTERS: Partial<Record<ArenaAction, Quarter>> = { powerLeft: -1, powerRight: 1 };

// true: клавиша обработана здесь
export function playerAct(battle: SingularityBattle, action: ArenaAction, isRepeat: boolean) {
  const quarter = QUARTERS[action];
  if (battle.rescue) {
    if (quarter && !isRepeat) saveByTurn(battle, quarter);
    return true; // фигуры в полёте нет, остальным клавишам делать нечего
  }
  if (quarter) {
    if (!isRepeat) turnFlyer(battle, quarter);
    return true;
  }
  if (action === 'power') {
    if (!isRepeat) discharge(battle);
    return true;
  }
  return action === 'hold' && !isRepeat && isHoldBlocked(battle);
}

export function discharge(battle: SingularityBattle) {
  const { field, core } = battle,
    ready = readyFaces(field, core);
  if (!ready.length) {
    emit(battle, { kind: 'dischargeRefused' });
    return;
  }
  const { faces, moves } = emptyFaces(field, core, ready, {
    isSliding: SINGULARITY.slideAfterFace,
    busy: busyCells(battle),
  });
  emit(battle, { kind: 'faceDischarged', faces, moves });
  for (const dir of ready) hit(battle, damage.face, 'face', faceMiddle(core, dir));
  if (battle.status !== 'play') return;
  giveMarks(battle, ready.length);
  after(battle, ms.face, () => settle(battle, cellsOf(moves)));
}

function spendCharge(battle: SingularityBattle) {
  battle.charge--;
  emit(battle, { kind: 'marked', marks: battle.marks, charge: battle.charge, gained: false });
}

function turnFlyer(battle: SingularityBattle, quarter: Quarter) {
  const from = battle.flyer!;
  if (!battle.charge) {
    emit(battle, { kind: 'turnRefused', reason: 'noCharge' });
    return;
  }
  const to = turnEntry(battle.field, from, quarter);
  if (!to) {
    emit(battle, { kind: 'turnRefused', reason: 'blocked' });
    return;
  }
  Object.assign(battle, { flyer: to, fallTime: 0, landTime: 0, landMoves: 0, driftTime: 0 });
  emit(battle, { kind: 'entryTurned', from, to: { ...to }, quarter });
  spendCharge(battle);
  after(battle, ms.entryTurn);
}

function saveByTurn(battle: SingularityBattle, quarter: Quarter) {
  if (!takeRescue(battle, turnDirection(battle.queue.next[0].dir, quarter))) {
    emit(battle, { kind: 'turnRefused', reason: 'blocked' });
    return;
  }
  emit(battle, { kind: 'rescueClosed', isSaved: true });
  spendCharge(battle);
}

// обмен в занятый вход не убивает, а просто не срабатывает
function isHoldBlocked(battle: SingularityBattle) {
  const { queue, flyer, field } = battle;
  if (!flyer || !queue.canHold || canEnter(field, queue.held ?? queue.next[0], flyer.dir)) return false;
  emit(battle, { kind: 'holdRefused' });
  return true;
}
