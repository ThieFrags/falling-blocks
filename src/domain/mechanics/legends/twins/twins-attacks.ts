/** Близнецы: чем отвечают глаза, когда ход сделан */
import { TWINS } from '../../../config/modes/legend-twins';
import { randomInt } from '../../../common/random';
import type { Point } from '../../../types';
import { after, emit } from '../../../arena/battle';
import { fits, queuedOf } from '../../../arena/flight';
import { blocksWhere, takeBlocks } from '../../../arena/field';
import { lose } from '../../../arena/legend';
import { CLEAR_MS, rowDamage } from '../../../arena/mechanics/clear-rows';
import { woundPart } from '../../../arena/mechanics/health-parts';
import { countMove } from '../../../arena/mechanics/neglect';
import { edgeHole, lowestColumns, pushStack, shedRows } from '../../../arena/mechanics/push-stack';
import {
  type Side,
  SIDES,
  clearHalves,
  halfOf,
  sideOfRow,
  topOf,
} from '../../../arena/mechanics/split-field';
import {
  CIRCLE_MOVES,
  TWINS_PHASE,
  type TwinsBattle,
  openEyes,
  patienceOf,
  survivorOf,
} from './twins-battle';

export function wound(
  battle: TwinsBattle,
  side: Side,
  points: number,
  at: Point | null = null,
  source = 'rows',
) {
  if (!woundPart(battle, battle.eyes[side], points, source, at) || battle.status !== 'play') return;
  closeEye(battle, side);
  if (battle.perks && battle.flyer) recallFlyer(battle);
}

// Глаз закрыл сувенир, и фигура ещё летит: она выйдет заново, уже к оставшемуся
function recallFlyer(battle: TwinsBattle) {
  battle.queue.next.unshift(queuedOf(battle.flyer!));
  cutMove(battle);
}

// вместе с глазом рассыпается и его постройка: играть там больше не придётся
function closeEye(battle: TwinsBattle, side: Side) {
  const { field } = battle,
    blocks = blocksWhere(field, (_, __, y) => sideOfRow(field, y) === side);
  takeBlocks(
    field,
    blocks.map(({ x, y }): Point => [x, y]),
  );
  battle.neglect = { up: 0, down: 0 };
  emit(battle, { kind: 'closed', side, blocks });
  after(battle, TWINS.closeMs);
}

export function attack(battle: TwinsBattle, side: Side) {
  emit(battle, { kind: 'squint', side });
  after(battle, TWINS.squintMs, () => {
    battle.neglect[side] = 0;
    const { field } = battle,
      top = topOf(field, side),
      half = halfOf(field, side),
      open = lowestColumns(half, side),
      hole = edgeHole(half, side) ?? open[randomInt(0, open.length - 1)],
      moved = pushStack(half, side, TWINS.flesh, hole);
    if (!moved) {
      lose(battle); // постройка дошла до середины
      return;
    }
    makeWay(battle);
    const blocks = moved.map(block => ({ ...block, y: block.y + top, fromY: block.fromY + top }));
    emit(battle, { kind: 'pushed', side, blocks });
    after(battle, TWINS.pushMs);
  });
}

export function enrage(battle: TwinsBattle, side: Side) {
  battle.neglect = { up: 0, down: 0 };
  for (const piece of battle.queue.next) Object.assign(piece, { dir: side, isDirHidden: false });
  emit(battle, { kind: 'enraged', side });
  after(battle, TWINS.rageShedAtMs, () => {
    const { field } = battle,
      top = topOf(field, side),
      blocks = shedRows(halfOf(field, side), side, TWINS.rageShedRows);
    if (blocks.length)
      emit(battle, { kind: 'shed', side, blocks: blocks.map(block => ({ ...block, y: block.y + top })) });
  });
  after(battle, TWINS.rageMs - TWINS.rageShedAtMs);
}

// В бою глаза толкают между ходами. На стенде приём можно вызвать и посреди полёта:
// тогда постройка отодвигает фигуру перед собой
function makeWay({ field, flyer, partner }: TwinsBattle) {
  for (const flying of [flyer, partner?.flyer])
    if (flying && !fits(field, flying)) flying.y += flying.dir === 'up' ? 1 : -1;
}

// фигуры хода легли; fed: чьи глаза их получили
export function finishMove(battle: TwinsBattle, fed: Side[]) {
  const wasRage = battle.phase === TWINS_PHASE.rage,
    wounded: Side[] = [];
  clearHalves(battle, {
    ms: CLEAR_MS,
    cleared(side, lines, at) {
      wounded.push(side);
      wound(battle, side, rowDamage(lines), at);
    },
    done() {
      if (battle.phase === TWINS_PHASE.unison) battle.circle = (battle.circle + 1) % CIRCLE_MOVES;
      // глаз закрылся этим ходом: впереди ярость, счёт начнётся заново
      if (survivorOf(battle) && !wasRage) return;
      // в ярости фигуры глаз не успокаивают, счёт сбивает только боль
      countMove(battle.neglect, wasRage ? wounded : fed);
      for (const side of openEyes(battle))
        if (battle.neglect[side] >= patienceOf(battle)) attack(battle, side);
    },
  });
}

// оборвать ход: стенд показывает приём прямо сейчас, без ожидания, пока фигура ляжет
export function cutMove(battle: TwinsBattle) {
  Object.assign(battle, { flyer: null, partner: null, wait: null, isPair: false, stage: 'resolve' });
}

// сколько здоровья у каждого, когда фазу открыли сразу; закрытым считаем верхний
export const eyesInPhase = (phase: number): Side[] => (phase === TWINS_PHASE.rage ? ['down'] : SIDES);
