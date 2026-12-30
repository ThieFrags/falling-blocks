/** Магнитуда: какие анимации идут, от чего начинаются и сколько длятся */
import type { Point } from '../../../../domain/types';
import { MAGNITUDE_LOOKS, MAGNITUDE_MS as MS } from '../../../../domain/config/modes/legend-magnitude';
import { opposite } from '../../../../domain/arena/direction';
import { type MovedBlock, blockAt, blocksWhere } from '../../../../domain/arena/field';
import { flyerCells } from '../../../../domain/arena/flight';
import { CLEAR_MS } from '../../../../domain/arena/mechanics/clear-rows';
import { copyField } from '../../../../domain/arena/mechanics/entry-room';
import { flipStructure } from '../../../../domain/arena/mechanics/gravity-flip';
import { findHoles } from '../../../../domain/arena/mechanics/holes';
import { placeOf } from '../../../../domain/arena/mechanics/pinned-block';
import type {
  MagnitudeBattle,
  MagnitudeEvent,
} from '../../../../domain/mechanics/legends/magnitude/magnitude';
import { type Motions, addMotion, startMotion, stopMotion } from '../motion';
import type { LegendMove } from '../legend-view';

export interface TurnData {
  isPreview: boolean; // «Облик»: туда и обратно, поле при этом не меняется
}
export interface FlipData extends TurnData {
  distance: number;
  way: number; // −1 вверх, 1 вниз
  touching: Point[];
  pinned: Point | null;
  hits: number; // сколько ударов уже было
}
export interface RowsData {
  rows: number[];
  strips: number[];
}
export interface HurtData {
  points: number;
  at: Point;
}

const LINGER_MS = 60; // шаг боя заканчивается позже анимации: пусть она его дождётся
const HURT_MS = 900;
export const BADGE_MS = 520;
const SURGE_MS = 1000;
const PREVIEW_TIMES = 2.3; // туда, пауза, обратно

const wayOf = (battle: MagnitudeBattle) => (battle.schedule.dir === 'up' ? -1 : 1);

export function reactTo(motions: Motions, battle: MagnitudeBattle, event: MagnitudeBattle['events'][number]) {
  const start = <D>(id: string, ms: number, data?: D) => startMotion(motions, id, ms, data);
  switch (event.kind) {
    case 'slammed':
      start('slam', 260, { from: flyerCells(event.from), to: flyerCells(event.to), look: event.to.look });
      break;
    case 'locked':
      start('lock', 200, event.cells);
      break;
    case 'damaged':
      addMotion<HurtData>(motions, 'hurt', HURT_MS, { points: event.points, at: event.at ?? [5, 10] });
      break;
    case 'phase':
      start('phase', MS.phase);
      break;
    case 'won':
      start('won', 3200);
      break;
    case 'lost':
    case 'rescued':
      start('lost', event.kind === 'lost' ? 2600 : 1100, event.blocks);
      break;
    default:
      reactToOwn(motions, battle, event as MagnitudeEvent);
  }
}

function reactToOwn(motions: Motions, battle: MagnitudeBattle, event: MagnitudeEvent) {
  const start = <D>(id: string, ms: number, data?: D) => startMotion(motions, id, ms, data);
  switch (event.kind) {
    case 'warned':
      start('badge', BADGE_MS);
      // перед последней фигурой спящий полюс уже пробует силу
      if (event.left === 1) start('surge', SURGE_MS);
      break;
    case 'marked':
      start('mark', 500);
      break;
    case 'filling':
      start('fill', MS.fill + LINGER_MS, event.cells);
      break;
    case 'filled':
      stopMotion(motions, 'fill');
      if (event.strips.length) start('weld', 500, event.strips);
      break;
    case 'waking':
      start<TurnData>('wake', MS.wake, { isPreview: false });
      break;
    case 'flipped':
      start<FlipData>('flip', MS.flip, {
        distance: event.distance,
        way: wayOf(battle),
        touching: event.touching,
        pinned: event.pinned,
        hits: 0,
        isPreview: false,
      });
      break;
    case 'released':
      start('release', MS.release, event.move);
      break;
    case 'rowsLit':
      start<RowsData>('rows', (event.strips.length ? MS.crack : CLEAR_MS) + LINGER_MS, event);
      break;
    case 'stripsBroken':
      start('shards', 900, event.blocks);
      break;
    case 'picked':
      start('pickaxe', MS.pickaxe + 240, event.block);
      break;
  }
}

export const MAGNITUDE_MOVES: LegendMove[] = [
  { id: 'wake', name: 'Просыпается другой полюс' },
  { id: 'filings', name: 'Опилки дрожат' },
  { id: 'badge', name: 'Отсчёт до смены' },
  { id: 'fill', name: 'Мусор набивается' },
  { id: 'flip', name: 'Перелёт и удар' },
  { id: 'turn', name: 'Смена целиком' },
  { id: 'weld', name: 'Серая полоса' },
  { id: 'crack', name: 'Полоса трескается' },
  { id: 'mark', name: 'Отметка на блоке', phases: [1] },
  { id: 'release', name: 'Блок отлипает', phases: [1] },
  { id: 'surge', name: 'Спящий дёргает поле' },
  { id: 'pickaxe', name: 'Кирка' },
  { id: 'hurt', name: 'Удар по боссу' },
  { id: 'phase', name: 'Вторая фаза', phases: [1] },
  { id: 'won', name: 'Победа: размагнитился' },
  { id: 'lost', name: 'Поражение' },
];

// Показать без игры, на том поле, что стоит на «Облике»
export function playMove(motions: Motions, battle: MagnitudeBattle, id: string) {
  const { field, schedule, pin } = battle,
    start = <D>(name: string, ms: number, data?: D) => startMotion(motions, name, ms, data),
    strip = field.blocks.findIndex(row => row.every(b => b?.look === MAGNITUDE_LOOKS.strip));
  motions.list = [];
  const holes = battle.holes.length ? battle.holes : findHoles(field, schedule.dir, battle.holeKind);
  const flip = () => {
    const to = opposite(schedule.dir),
      copy = copyField(field),
      { distance, touching } = flipStructure(copy, to, pin ? [pin.block] : []);
    start<FlipData>('flip', MS.flip * PREVIEW_TIMES, {
      distance,
      way: -wayOf(battle),
      touching,
      pinned: pin && placeOf(field, pin.block),
      hits: 0,
      isPreview: true,
    });
  };
  switch (id) {
    case 'wake':
      start<TurnData>('wake', MS.wake * PREVIEW_TIMES * 1.4, { isPreview: true });
      break;
    case 'filings':
      start('panic', 1800);
      break;
    case 'badge':
      start('badge', BADGE_MS);
      start('panic', 900);
      break;
    case 'fill':
      start('fill', MS.fill, holes);
      break;
    case 'flip':
      flip();
      break;
    case 'turn':
      start('fill', MS.fill, holes);
      break;
    case 'weld':
      if (strip >= 0) start('weld', 700, [strip]);
      break;
    case 'crack':
      if (strip >= 0) start<RowsData>('rows', MS.crack, { rows: [strip - 1], strips: [strip] });
      break;
    case 'mark':
    case 'surge':
      start(id, id === 'mark' ? 700 : SURGE_MS);
      break;
    case 'release':
      previewRelease(motions, battle);
      break;
    case 'pickaxe': {
      const block = blocksWhere(field, () => true)[0];
      if (block) start('pickaxe', MS.pickaxe + 240, block);
      break;
    }
    case 'hurt':
      start<HurtData>('hurt', HURT_MS, { points: 24, at: [5, 16] });
      break;
    case 'phase':
      start('phase', MS.phase);
      break;
    case 'won':
      start('won', 3200);
      break;
    case 'lost':
      start(
        'lost',
        2600,
        blocksWhere(field, () => true),
      );
      break;
  }
  // что показать следом: перелёт после мусора, осколки после трещины
  const shatter = () => {
    if (strip >= 0)
      start(
        'shards',
        900,
        blocksWhere(field, (_, x, y) => y === strip),
      );
  };
  return { flip, shatter };
}

// отмеченный блок прилетает на своё место от противоположной стены
function previewRelease(motions: Motions, { field, pin, schedule }: MagnitudeBattle) {
  const at = pin && placeOf(field, pin.block);
  if (!at) return;
  const [x, y] = at,
    fromY = schedule.dir === 'down' ? 0 : field.height - 1;
  startMotion<MovedBlock>(motions, 'release', MS.release * 1.6, {
    ...blockAt(field, x, y)!,
    x,
    y,
    fromX: x,
    fromY,
  });
}
