/** Магнитуда: состояние боя и смена полюсов по шагам */
import { MAGNITUDE, MAGNITUDE_LOOKS, MAGNITUDE_MS as MS } from '../../../config/modes/legend-magnitude';
import type { Point } from '../../../types';
import { type Battle, after, emit } from '../../../arena/battle';
import type { Direction } from '../../../arena/direction';
import { type Block, type MovedBlock, type PlacedBlock, copyField } from '../../../arena/field';
import { type Flip, flipStructure } from '../../../arena/mechanics/gravity-flip';
import { hasEntryRoom } from '../../../arena/mechanics/entry-room';
import { type HoleKind, fillHoles, findHoles } from '../../../arena/mechanics/holes';
import { type StripEvent, turnToStrips } from '../../../arena/mechanics/gray-strip';
import { type Pin, choosePin, letGo, placeOf } from '../../../arena/mechanics/pinned-block';
import { type TurnSchedule, aimQueue, countPiece, turnNow } from '../../../arena/mechanics/turn-schedule';

export type MagnitudeEvent =
  | StripEvent
  | { kind: 'warned'; left: number; to: Direction } // отсчёт: осталось столько фигур
  | { kind: 'marked'; at: Point } // этот блок залипнет
  | { kind: 'filling'; cells: Point[] } // опилки сбиваются в мусор
  | { kind: 'filled'; cells: Point[]; strips: number[] }
  | { kind: 'waking'; to: Direction } // просыпается другой полюс
  | ({ kind: 'flipped'; pinned: Point | null } & Flip) // блоки уже на новом месте
  | { kind: 'released'; move: MovedBlock } // залипший блок отпущен
  | { kind: 'picked'; block: PlacedBlock }; // кирка разбила блок

export interface MagnitudeBattle extends Battle<MagnitudeEvent> {
  schedule: TurnSchedule;
  holeKind: HoleKind;
  holes: Point[]; // что станет мусором, если сменить полюса прямо сейчас
  pin: Pin | null;
  pickaxes: number;
}

const rulesOf = (battle: MagnitudeBattle) => MAGNITUDE.phases[battle.phase];
export const isWarning = ({ schedule }: MagnitudeBattle) => schedule.left <= MAGNITUDE.warningPieces;

// Примерить смену с этим блоком на стене: остальные сдвинутся, и новая фигура сможет войти
function isSafePin(battle: MagnitudeBattle, block: Block) {
  const { schedule, holeKind } = battle,
    field = copyField(battle.field),
    to = schedule.turn(schedule.dir);
  fillHoles(field, findHoles(field, schedule.dir, holeKind), MAGNITUDE_LOOKS.junk);
  return flipStructure(field, to, [block]).distance > 0 && hasEntryRoom(field, to, MAGNITUDE.entryRows);
}
const isPinValid = (battle: MagnitudeBattle, { block }: Pin) =>
  placeOf(battle.field, block) !== null && isSafePin(battle, block);

export function markPin(battle: MagnitudeBattle) {
  if (battle.pin && (battle.pin.isStuck || isPinValid(battle, battle.pin))) return;
  battle.pin = choosePin(battle.field, block => isSafePin(battle, block));
  if (battle.pin) emit(battle, { kind: 'marked', at: placeOf(battle.field, battle.pin.block)! });
}

export function refreshHoles(battle: MagnitudeBattle) {
  const { schedule, holeKind, pin } = battle,
    field = copyField(battle.field),
    stuck = pin?.isStuck && placeOf(field, pin.block);
  // залипший скоро улетит: столбец под ним не дырка
  if (stuck) letGo(field, stuck, schedule.dir);
  battle.holes = findHoles(field, schedule.dir, holeKind);
}

// Поле изменилось: пересчитать дырки, отметку и стрелки у «Дальше»
export function refreshThreat(battle: MagnitudeBattle, isFlying = false) {
  const { schedule } = battle;
  refreshHoles(battle);
  if (isWarning(battle) && rulesOf(battle).isPinning) markPin(battle);
  else if (!battle.pin?.isStuck) battle.pin = null;
  aimQueue(battle.queue, schedule, isFlying);
}

// первая фигура после смены легла: блок отлипает и догоняет постройку
export function releasePin(battle: MagnitudeBattle) {
  if (!battle.pin?.isStuck) return;
  const from = placeOf(battle.field, battle.pin.block);
  battle.pin = null;
  if (!from) return;
  emit(battle, { kind: 'released', move: letGo(battle.field, from, battle.schedule.dir) });
  after(battle, MS.release);
}

// ряды игрока уже убраны
export function finishMove(battle: MagnitudeBattle) {
  if (countPiece(battle.schedule)) turnPoles(battle);
}

// Смена полюсов: дырки, пробуждение, перелёт. Каждый шаг ждёт свою анимацию
export function turnPoles(battle: MagnitudeBattle) {
  const { field, schedule } = battle,
    cells = findHoles(field, schedule.dir, battle.holeKind);
  if (battle.pin && !isPinValid(battle, battle.pin)) battle.pin = null;
  battle.holes = cells;
  if (!cells.length) {
    wake(battle);
    return;
  }
  emit(battle, { kind: 'filling', cells });
  after(battle, MS.fill, () => {
    fillHoles(field, cells, MAGNITUDE_LOOKS.junk);
    battle.holes = [];
    // своих полных рядов уже нет: всё, что собралось сейчас, собрал мусор
    emit(battle, { kind: 'filled', cells, strips: turnToStrips(field, MAGNITUDE_LOOKS.strip) });
    wake(battle);
  });
}

function wake(battle: MagnitudeBattle) {
  turnNow(battle.schedule);
  emit(battle, { kind: 'waking', to: battle.schedule.dir });
  aimQueue(battle.queue, battle.schedule, false);
  after(battle, MS.wake, () => fly(battle));
}

function fly(battle: MagnitudeBattle) {
  const { field, pin, schedule } = battle,
    flip = flipStructure(field, schedule.dir, pin ? [pin.block] : []);
  if (pin) pin.isStuck = true;
  // ряд мог сложиться и о залипший блок: игрок его не собирал
  turnToStrips(field, MAGNITUDE_LOOKS.strip);
  emit(battle, { kind: 'flipped', pinned: pin && placeOf(field, pin.block), ...flip });
  after(battle, MS.flip);
}
