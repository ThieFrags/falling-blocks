/** Пожиратель фигур: состояние, события и вопросы к ним, общие для боя и картинки */
import type { Point } from '../../../types';
import { EATER } from '../../../config/modes/legend-eater';
import type { Battle } from '../../../arena/battle';
import type { Direction } from '../../../arena/direction';
import { type PlacedBlock, isBody } from '../../../arena/field';
import { type FieldBody, sideCells } from '../../../arena/mechanics/body-in-field';
import type { ColumnDrop } from '../../../arena/mechanics/column-drops';
import type { Meal } from '../../../arena/mechanics/digestion';
import { willFeed } from '../../../arena/mechanics/feeding';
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

export const DIGEST_PHASE = 1; // со второй фазы съеденное возвращается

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
  return battle.flyer!.t === battle.order.t ? 'right' : 'wrong';
}
