/** Близнецы: какие анимации есть и как показать каждую на примерном поле, без хода логики */
import { TWINS } from '../../../../domain/config/modes/legend-twins';
import { blocksWhere } from '../../../../domain/arena/field';
import { landingAt } from '../../../../domain/arena/mechanics/center-launch';
import { type Side, SIDES, sideOfRow } from '../../../../domain/arena/mechanics/split-field';
import {
  TWINS_PHASE,
  type TwinsBattle,
  type TwinsEvent,
  favouriteOf,
  survivorOf,
} from '../../../../domain/mechanics/legends/twins/twins-battle';
import type { LegendMove } from '../legend-view';
import { type Motions, startMotion } from '../motion';

const { choice, unison, rage } = TWINS_PHASE;

export const TWINS_MOVES: LegendMove[] = [
  { id: 'gaze', name: 'Взгляд за фигурой' },
  { id: 'blink', name: 'Моргнуть' },
  { id: 'lids', name: 'Веко по ходам' },
  { id: 'sent', name: 'Фигуру отдали', phases: [choice] },
  { id: 'push', name: 'Прищур и толчок' },
  { id: 'pain', name: 'Больно' },
  { id: 'grown', name: 'Срастание', phases: [unison] },
  { id: 'unison', name: 'Моргнуть вместе', phases: [unison] },
  { id: 'split', name: 'Раздвоение', phases: [unison] },
  { id: 'blocked', name: 'Помеха одной', phases: [unison] },
  { id: 'close', name: 'Глаз закрылся' },
  { id: 'enraged', name: 'Вспышка ярости', phases: [rage] },
  { id: 'won', name: 'Оба закрыты' },
  { id: 'lost', name: 'Поражение' },
];

export const GAZE_MS = 2600,
  LIDS_MS = 3200;
const BLINK_MOVE_MS = 260,
  FLIGHT_MS = 2400;

interface Stage {
  motions: Motions;
  react: (event: TwinsEvent) => void;
  later: (ms: number, run: () => void) => void;
  pain: (side: Side, points: number) => void;
}

// настоящие события логики, только с примерными данными; чего у логики нет, запускаем прямо
export function playMove({ motions, react, later, pain }: Stage, battle: TwinsBattle, id: string) {
  const side = favouriteOf(battle),
    blocksAt = (where: Side) => blocksWhere(battle.field, (_, __, y) => sideOfRow(battle.field, y) === where);
  if (id === 'gaze') startMotion(motions, 'gaze', GAZE_MS);
  if (id === 'blink') startMotion(motions, 'blink', BLINK_MOVE_MS);
  if (id === 'lids') startMotion(motions, 'lids', LIDS_MS);
  if (id === 'sent' && battle.flyer) {
    const { field, flyer } = battle;
    startMotion(motions, 'flight', FLIGHT_MS, [
      flyer.y - landingAt(field, flyer, 'up').y,
      landingAt(field, flyer, 'down').y - flyer.y,
    ]);
    react({ kind: 'sent', side: 'up' });
    later(FLIGHT_MS / 2, () => react({ kind: 'sent', side: 'down' }));
  }
  if (id === 'push') {
    react({ kind: 'squint', side });
    startMotion(motions, `retract-${side}`, TWINS.squintMs, 1);
    later(TWINS.squintMs, () => react({ kind: 'pushed', side, blocks: [] }));
  }
  if (id === 'pain') pain(side, 42);
  if (id === 'grown' || id === 'unison' || id === 'split') react({ kind: id });
  if (id === 'blocked') react({ kind: 'blocked', sides: ['up'], step: 1 });
  if (id === 'close') react({ kind: 'closed', side, blocks: blocksAt(side) });
  if (id === 'enraged') {
    const angry = survivorOf(battle) ?? side;
    react({ kind: 'enraged', side: angry });
    later(TWINS.rageShedAtMs, () =>
      startMotion(motions, `retract-${angry}`, TWINS.rageMs - TWINS.rageShedAtMs, TWINS.rageShedRows),
    );
  }
  if (id === 'won')
    for (const eye of SIDES)
      if (battle.eyes[eye].hp) react({ kind: 'closed', side: eye, blocks: blocksAt(eye) });
  if (id === 'lost') startMotion(motions, 'lost', LOST_MS);
}
export const LOST_MS = 1900;
