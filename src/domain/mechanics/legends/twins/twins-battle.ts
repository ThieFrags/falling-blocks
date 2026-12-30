/** Близнецы: состояние боя, события и вопросы к ним */
import { TWINS } from '../../../config/modes/legend-twins';
import type { Battle } from '../../../arena/battle';
import type { MovedBlock, PlacedBlock } from '../../../arena/field';
import type { CenterWait } from '../../../arena/mechanics/center-launch';
import type { HealthParts } from '../../../arena/mechanics/health-parts';
import type { PairPartner } from '../../../arena/mechanics/mirror-pair';
import { type Neglect, mostNeglected } from '../../../arena/mechanics/neglect';
import { type Side, SIDES } from '../../../arena/mechanics/split-field';

export const TWINS_PHASE = { choice: 0, unison: 1, rage: 2 };

// глаз называем по стороне, за которой он стоит
export type TwinsEvent =
  | { kind: 'sent'; side: Side }
  | { kind: 'blocked'; sides: Side[]; step: 1 | -1 } // пара не сдвинулась: кому помешали и куда шли
  | { kind: 'squint'; side: Side }
  | { kind: 'pushed'; side: Side; blocks: MovedBlock[] }
  | { kind: 'grown' } // между глазами вырос нерв
  | { kind: 'unison' }
  | { kind: 'split' }
  | { kind: 'closed'; side: Side; blocks: PlacedBlock[] }
  | { kind: 'enraged'; side: Side }
  | { kind: 'shed'; side: Side; blocks: PlacedBlock[] }; // ряды у края осыпались, остальное село на их место

export interface TwinsBattle extends Battle<TwinsEvent> {
  eyes: HealthParts<Side>;
  neglect: Neglect<Side>;
  wait: CenterWait | null; // фигура в центре ждёт, пока её отправят
  isPair: boolean; // этот ход зеркальный
  partner: PairPartner | null; // верхняя из пары, пока летят обе; нижняя всегда flyer
  circle: number; // какой ход круга второй фазы: сначала пары, потом обычные
}

export const TWINS_EXTRA = (): Omit<TwinsBattle, keyof Battle> => ({
  eyes: { up: { hp: TWINS.hp / 2, maxHp: TWINS.hp / 2 }, down: { hp: TWINS.hp / 2, maxHp: TWINS.hp / 2 } },
  neglect: { up: 0, down: 0 },
  wait: null,
  isPair: false,
  partner: null,
  circle: 0,
});

export const openEyes = ({ eyes }: TwinsBattle) => SIDES.filter(side => eyes[side].hp > 0);
// последний открытый глаз; null, пока открыты оба или закрыты оба
export const survivorOf = (battle: TwinsBattle) => {
  const open = openEyes(battle);
  return open.length === 1 ? open[0] : null;
};

// через сколько ходов без внимания глаз толкает постройку
export const patienceOf = (battle: TwinsBattle) =>
  battle.phase === TWINS_PHASE.rage ? TWINS.rageMoves : TWINS.ignoredMoves;

// Куда пробел отправит ждущую фигуру: к глазу, который ближе к толчку, при равенстве к более здоровому
export function favouriteOf(battle: TwinsBattle): Side {
  const { eyes, neglect } = battle,
    byHealth = openEyes(battle).sort((a, b) => eyes[b].hp - eyes[a].hp);
  return byHealth.length ? mostNeglected(neglect, byHealth) : 'up';
}

export const CIRCLE_MOVES = TWINS.pairMoves + TWINS.singleMoves;
export const isPairTurn = (circle: number) => circle < TWINS.pairMoves;
