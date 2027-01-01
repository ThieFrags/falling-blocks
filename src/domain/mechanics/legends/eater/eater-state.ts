/** Пожиратель фигур: состояние, события и вопросы к ним, общие для боя и картинки */
import type { Point } from '../../../types';
import { EATER, EATER_MS } from '../../../config/modes/legend-eater';
import type { Battle } from '../../../arena/battle';
import type { Direction } from '../../../arena/direction';
import { type PlacedBlock, isBody } from '../../../arena/field';
import { type FieldBody, sideCells } from '../../../arena/mechanics/body-in-field';
import type { ColumnDrop } from '../../../arena/mechanics/column-drops';
import type { Meal } from '../../../arena/mechanics/digestion';
import { willFeed } from '../../../arena/mechanics/feeding';
import { isCaughtExcept } from '../../../arena/mechanics/side-trap';
import type { PieceOrder } from '../../../arena/mechanics/piece-order';

export type EaterEvent =
  | { kind: 'ordered'; t: number; side: Direction }
  | { kind: 'starved' } // до пасти не добраться: закрыл её, самое время ловить
  | { kind: 'swallowed'; blocks: PlacedBlock[]; t: number; look: string; isRight: boolean }
  | { kind: 'budded'; cell: Point } // почка нароста, твёрдой станет через ход
  | { kind: 'grew'; cell: Point }
  | { kind: 'budPopped'; cell: Point }
  | { kind: 'shed'; cells: Point[] }
  | { kind: 'bitten'; blocks: PlacedBlock[] } // злится: заказ пропущен
  | { kind: 'spat'; blocks: PlacedBlock[] } // летят в отмеченные столбцы, на поле лягут через EATER_MS.spit
  | { kind: 'trapped'; cells: Point[] }
  | { kind: 'freed'; blocks: PlacedBlock[] } // вырвался из ловушки: блоки у меток вдребезги
  | { kind: 'jumped'; from: Point; to: Point }
  | { kind: 'stayed' }
  | { kind: 'burped'; t: number; parts: PlacedBlock[][] }
  | { kind: 'healed'; points: number } // последняя стадия: чужая фигура тоже еда
  | { kind: 'gnawed'; blocks: PlacedBlock[] } // последняя стадия: прогрыз путь к пасти
  | { kind: 'snacked'; blocks: PlacedBlock[] }; // выплюнутое упало прямо в открытую пасть

export interface EaterBattle extends Battle<EaterEvent> {
  body: FieldBody;
  side: Direction; // куда смотрит пасть
  order: PieceOrder | null; // пасть открыта, пока есть заказ
  rest: { left: number } | null; // пасть закрыта, через столько укладок прыжок
  ordersMade: number;
  bud: Point | null; // место будущего нароста, отсчёт как у FieldBody.growths
  nextSpot: Point | null; // куда прыгнет
  spits: ColumnDrop[]; // куда плюнет, если заказ пропустят
  meals: Meal[]; // что переваривается
  mustTurn: boolean; // прыгать было некуда: следующая пасть откроется с другой стороны
}

export const TNT_MEAL = { t: -1, look: 'tnt' }; // динамит от игрока: не фигура, но еда годная

export const DIGEST_PHASE = 1; // со второй фазы съеденное возвращается
export const LAST_PHASE = 2; // пасть больше не закрывается

export const isLastBite = ({ phase }: EaterBattle) => phase >= LAST_PHASE;

// сколько длится приём сейчас: в последней стадии он торопится
export const eaterMs = (battle: EaterBattle, act: keyof typeof EATER_MS) =>
  EATER_MS[act] * (isLastBite(battle) ? EATER.last.pace : 1);

export const freshEater = (): Omit<EaterBattle, keyof Battle> => ({
  body: { ...EATER.body, growths: [] },
  side: 'up',
  order: null,
  rest: null,
  ordersMade: 0,
  bud: null,
  nextSpot: null,
  spits: [],
  meals: [],
  mustTurn: false,
});

// клетки пасти, если бы она смотрела в эту сторону: нарост рот не закрывает, но место занимает
export const mouthAt = ({ field, body }: EaterBattle, side: Direction): Point[] =>
  sideCells(body, side).filter(([x, y]) => !isBody(field, x, y));

export const openMouth = (battle: EaterBattle): Point[] => (battle.order ? mouthAt(battle, battle.side) : []);

// что будет, если сбросить фигуру сейчас: накормит, рассердит или пролетит мимо
export function foresee(battle: EaterBattle): 'right' | 'wrong' | null {
  if (!battle.order || !willFeed(battle, openMouth(battle))) return null;
  const { t, isTnt } = battle.flyer!;
  return isTnt || t === battle.order.t ? 'right' : 'wrong';
}

// Последняя стадия: три бока закрыты, а в четвёртом открытая пасть. Верная фигура застрянет в ней вместо блока
export const isReadyToSnag = (battle: EaterBattle) =>
  isLastBite(battle) && battle.order !== null && isCaughtExcept(battle.field, battle.body, battle.side);
