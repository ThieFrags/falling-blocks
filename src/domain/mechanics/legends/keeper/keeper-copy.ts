/** копия прошлого хода у Хранителя: когда выбирается, когда падает и чем это кончится */
import { KEEPER } from '../../../config/modes/legend-keeper';
import { type Battle, after, emit } from '../../../arena/battle';
import { type Flyer, fits, landingOf, launch } from '../../../arena/flight';
import { rowDamage } from '../../../arena/mechanics/clear-rows';
import { type CopyEvent, aimCopy, dropCopy } from '../../../arena/mechanics/copy-drop';
import { mostDangerous } from '../../../arena/mechanics/echo-choice';
import { type ForecastTurn, forecast } from '../../../arena/mechanics/landing-forecast';
import {
  type GhostCycle,
  finishRepeat,
  repeatedMove,
  resetCycle,
  startRepeat,
} from '../../../arena/mechanics/ghost-cycle';
import { type MoveRecord, type MoveTrack, isTapeFull } from '../../../arena/mechanics/move-record';

export type KeeperEvent =
  | CopyEvent
  | { kind: 'recorded'; record: MoveRecord; sector: number }
  | { kind: 'struck'; record: MoveRecord; sector: number } // часы пробили и выбрали эхо
  | { kind: 'rewound' } // запись заполнена, стрелки идут назад, начинается повтор
  | { kind: 'ghostOut'; record: MoveRecord; sector: number } // призрак вышел повторять этот ход
  | { kind: 'wiped' }; // циферблат пуст, запись с начала

// копия, которая упадёт сразу после хода игрока
export interface PendingCopy {
  record: MoveRecord;
  sector: number; // деление циферблата, с нуля
}

export interface KeeperBattle extends Battle<KeeperEvent> {
  cycle: GhostCycle;
  track: MoveTrack | null; // путь фигуры, которой игрок ходит сейчас
  copy: PendingCopy | null;
}

const ECHO = 0; // номер первой фазы; во второй призрак

// Копия выбрана: для эха самая опасная, для призрака следующая по порядку.
// Выбор больше не меняется, сколько бы поле ни изменилось за ход
export function callCopy(battle: KeeperBattle) {
  const { cycle } = battle,
    { records } = cycle.tape;
  if (battle.copy || !isTapeFull(cycle.tape)) return;
  if (battle.phase === ECHO) {
    const sector = mostDangerous(battle.field, records);
    battle.copy = { record: records[sector], sector };
    emit(battle, { kind: 'struck', ...battle.copy });
    after(battle, KEEPER.strikeMs);
    return;
  }
  const release = () => {
    battle.copy = { record: repeatedMove(cycle)!, sector: cycle.turn! };
    emit(battle, { kind: 'ghostOut', ...battle.copy });
  };
  if (startRepeat(cycle)) {
    emit(battle, { kind: 'rewound' });
    after(battle, KEEPER.rewindMs, release);
  } else release();
}

// Кого часы выбрали бы, если бы пробили сейчас: по этой метке игрок узнаёт опасность раньше боя
export const likelyEcho = ({ phase, copy, field, cycle }: KeeperBattle) =>
  phase === ECHO && !copy && !isTapeFull(cycle.tape) && cycle.tape.records.length
    ? mostDangerous(field, cycle.tape.records)
    : null;

export function throwCopy(battle: KeeperBattle) {
  const { copy, cycle } = battle;
  if (!copy) return;
  battle.copy = null;
  dropCopy(battle, copy.record, {
    ...KEEPER.copy,
    damage: lines => rowDamage(lines) * KEEPER.copy.damageShare,
    done() {
      // после эха запись начинается с начала, после призрака когда повторены все ходы
      const isOver = battle.phase === ECHO || finishRepeat(cycle);
      if (!isOver) return;
      resetCycle(cycle);
      emit(battle, { kind: 'wiped' });
    },
  });
}

// Что будет с копией, если сбросить фигуру сейчас. Считается вместе с рядами, которые уберёт игрок
export interface CopyForecast {
  copy: Flyer;
  isCramped: boolean; // не поместится и рассыплется
  isDeadly: boolean; // перекроет вход следующей фигуре
  playerRows: number[]; // эти ряды уберёт игрок, на поле до его хода
  copyRows: number[]; // эти копия, на поле после хода игрока
}

export function forecastCopy(battle: KeeperBattle): CopyForecast | null {
  const { copy, flyer, field, queue } = battle;
  if (!copy) return null;
  const turns: ForecastTurn[] = [
    { land: then => aimCopy(then, copy.record, KEEPER.copy.look).to, breaksOutside: true },
  ];
  if (flyer) turns.unshift({ land: then => landingOf(then, flyer) });
  const later = forecast(field, turns),
    result = later.turns.at(-1)!,
    [next] = queue.next;
  return {
    copy: result.flyer,
    isCramped: result.isCramped,
    isDeadly: !fits(later.field, launch(later.field, next.t, next.look, next.id, next.dir)),
    playerRows: flyer ? later.turns[0].rows : [],
    copyRows: result.rows,
  };
}
