/** Пожиратель фигур: ход босса, собранный из механик арены */
import type { Point } from '../../../types';
import { EATER, EATER_LEFTOVERS, EATER_MS } from '../../../config/modes/legend-eater';
import { after, emit, hit } from '../../../arena/battle';
import { DIRECTIONS, type Direction } from '../../../arena/direction';
import { NO_PIECE, type PlacedBlock, copyField, takeBlocks } from '../../../arena/field';
import type { Flyer } from '../../../arena/flight';
import { biteBlocks } from '../../../arena/mechanics/bite-blocks';
import { breakOut } from '../../../arena/mechanics/break-out';
import { hardenBud, pickBud, shedGrowths } from '../../../arena/mechanics/body-growth';
import { bodyCenter, sideMiddle } from '../../../arena/mechanics/body-in-field';
import { canStand, isSupported, moveBody, pickSpot } from '../../../arena/mechanics/body-jump';
import { clearRows } from '../../../arena/mechanics/clear-rows';
import { landDrops, placeDrops, scatterDrops } from '../../../arena/mechanics/column-drops';
import { digest, ripenMeals } from '../../../arena/mechanics/digestion';
import { takePiece } from '../../../arena/mechanics/feeding';
import { gnawWay } from '../../../arena/mechanics/gnaw-way';
import { heal } from '../../../arena/mechanics/heal';
import { pickOrder } from '../../../arena/mechanics/piece-order';
import { touches } from '../../../arena/mechanics/piece-reach';
import { isCaught, trapMarks } from '../../../arena/mechanics/side-trap';
import {
  DIGEST_PHASE,
  type EaterBattle,
  LAST_PHASE,
  eaterMs,
  isLastBite,
  isReadyToSnag,
  mouthAt,
  openMouth,
} from './eater-state';

type Next = () => void;
const nothing: Next = () => {};
const DOT: Point[] = [[0, 0]];

export function resolveEater(battle: EaterBattle, placed: Point[], flyer: Flyer) {
  settleBud(battle);
  if (touches(placed, openMouth(battle))) eat(battle, takePiece(battle.field, flyer.id), flyer);
  else settleField(battle, () => ripen(battle, () => passMove(battle)));
}

function settleBud(battle: EaterBattle) {
  const { bud, body, field } = battle;
  if (!bud) return;
  battle.bud = null;
  const cell: Point = [body.x + bud[0], body.y + bud[1]];
  emit(battle, { kind: hardenBud(field, body, bud) ? 'grew' : 'budPopped', cell });
}

// ловушка раньше рядов: собранный ряд не должен отменять поимку
function settleField(battle: EaterBattle, next: Next) {
  if (isCaught(battle.field, battle.body)) springTrap(battle, next);
  else clearRows(battle, { done: next });
}

// ---------- кормление ----------
export function eat(
  battle: EaterBattle,
  blocks: PlacedBlock[],
  { t, look }: Pick<Flyer, 't' | 'look'>,
  willSnag = isReadyToSnag(battle),
) {
  const isRight = battle.order?.t === t,
    isLast = isLastBite(battle),
    { x, y } = battle.body;
  emit(battle, { kind: 'swallowed', blocks, t, look, isRight });
  after(battle, eaterMs(battle, 'swallow'), () => {
    if (isRight) enjoy(battle);
    else sulk(battle);
    if (battle.status !== 'play') return;
    // съеденное начнёт перевариваться со следующего хода
    const fresh =
      battle.phase >= DIGEST_PHASE
        ? [
            digest(
              battle.field,
              { t, look },
              EATER_LEFTOVERS,
              isLast ? EATER.last.digestMoves : EATER.digestMoves,
            ),
          ]
        : [];
    after(battle, isRight ? eaterMs(battle, 'choke') : eaterMs(battle, 'grimace'), () =>
      ripen(battle, () => {
        battle.meals.push(...fresh);
        if (!isRight) passMove(battle);
        else if (isLast && willSnag) springTrap(battle, nothing);
        // место могло смениться и раньше: отрыжка закрыла последнюю метку, и он уже отпрыгнул
        else if (isLast && battle.body.x === x && battle.body.y === y) hop(battle);
        // а в остальных фазах сытый босс ход пропускает
      }),
    );
  });
}

export function enjoy(battle: EaterBattle) {
  const cells = shedGrowths(battle.field, battle.body);
  battle.bud = null;
  if (cells.length) emit(battle, { kind: 'shed', cells });
  battle.order = null;
  hit(battle, EATER.damage.feed, 'feed', bodyCenter(battle.body));
  if (battle.status === 'play' && !isLastBite(battle))
    startRest(battle, EATER.rest.moves + EATER.rest.fedBonus);
}

function sulk(battle: EaterBattle) {
  const { field, body, side, order } = battle;
  if (isLastBite(battle)) {
    const points = heal(battle, EATER.last.heal, battle.maxHp * EATER.last.from);
    if (points) emit(battle, { kind: 'healed', points });
  }
  battle.bud = pickBud(field, body, { max: EATER.maxGrowths, topRows: EATER.topRows, keepSide: side });
  if (battle.bud) emit(battle, { kind: 'budded', cell: [body.x + battle.bud[0], body.y + battle.bud[1]] });
  else if (order) order.left = 1; // расти некуда: этот ход и сорвёт заказ
}

// ---------- ход прошёл ----------
function passMove(battle: EaterBattle) {
  if (battle.order) {
    battle.order.left--;
    if (battle.order.left <= 0) missOrder(battle);
    else if (isLastBite(battle)) refreshSpot(battle);
  } else if (battle.rest) {
    battle.rest.left--;
    if (battle.rest.left <= 0) jump(battle, battle.nextSpot);
    else refreshSpot(battle);
  }
}

export function startRest(battle: EaterBattle, moves: number) {
  battle.order = null;
  battle.rest = { left: moves };
  battle.nextSpot = null;
  refreshSpot(battle);
}

// Объявленное место заняли или под ним пропала опора: пока есть время, выбирает другое.
// Лучше ничего нет: остаётся при своём, метка не прыгает по полю зря
function refreshSpot(battle: EaterBattle) {
  const { field, body, nextSpot } = battle,
    isFree = isSpotFree(battle);
  if (isFree && isSupported(field, body, nextSpot!)) return;
  const spot = findSpot(battle);
  if (!isFree || (spot && isSupported(field, body, spot))) battle.nextSpot = spot;
}
const isSpotFree = ({ field, body, nextSpot }: EaterBattle) =>
  nextSpot !== null && canStand(field, body, nextSpot, EATER.topRows);
const findSpot = ({ field, body }: EaterBattle) =>
  pickSpot(field, body, { ...EATER.jump, topRows: EATER.topRows });

export function missOrder(battle: EaterBattle) {
  const blocks = biteBlocks(battle.field, bodyCenter(battle.body), EATER.bite);
  battle.order = null;
  emit(battle, { kind: 'bitten', blocks });
  after(battle, eaterMs(battle, 'bite'), () => {
    // сколько откусил, столько и выплюнул
    const landed = landDrops(battle.field, battle.spits.slice(0, blocks.length), EATER.topRows);
    battle.spits = [];
    emit(battle, { kind: 'spat', blocks: landed.flat() });
    after(battle, landed.length ? eaterMs(battle, 'spit') : 0, () => {
      placeDrops(battle.field, landed);
      // в последней стадии не отдыхает: тут же попросит снова
      if (!isLastBite(battle)) startRest(battle, EATER.rest.moves);
      settleField(battle, nothing);
    });
  });
}

// ---------- прыжок и ловушка ----------
// в объявленное место; если его успели занять, ищет другое
export function hop(battle: EaterBattle) {
  if (!isSpotFree(battle)) battle.nextSpot = findSpot(battle);
  jump(battle, battle.nextSpot);
}

export function jump(battle: EaterBattle, to: Point | null) {
  const { field, body } = battle,
    from: Point = [body.x, body.y];
  Object.assign(battle, { rest: null, nextSpot: null, bud: null });
  if (!to || !canStand(field, body, to, EATER.topRows)) {
    battle.mustTurn = true;
    emit(battle, { kind: 'stayed' });
    after(battle, eaterMs(battle, 'stay'));
    return;
  }
  moveBody(field, body, to);
  emit(battle, { kind: 'jumped', from, to });
  after(battle, eaterMs(battle, 'jump'));
}

export function springTrap(battle: EaterBattle, next: Next) {
  const { field, body } = battle;
  emit(battle, { kind: 'trapped', cells: trapMarks(field, body).map(mark => mark.cell) });
  after(battle, eaterMs(battle, 'trap'), () => {
    hit(battle, EATER.damage.trap, 'trap', bodyCenter(body));
    if (battle.status !== 'play') return;
    clearRows(battle, {
      done: () => {
        battle.order = null;
        battle.spits = [];
        escape(battle);
        next();
      },
    });
  });
}

// Вырвался: блоки у меток вдребезги. Иначе над его ямой осталась бы крыша, а если прыгать некуда,
// ту же ловушку можно было бы засчитывать каждый ход
function escape(battle: EaterBattle) {
  const { field, body } = battle,
    blocks = breakOut(field, body, EATER.breakOut);
  if (blocks.length) emit(battle, { kind: 'freed', blocks });
  hop(battle);
}

// ---------- несварение ----------
export function ripen(battle: EaterBattle, next: Next) {
  const { due, rest } = ripenMeals(battle.meals);
  battle.meals = rest;
  burp(battle, due, next);
}

function burp(battle: EaterBattle, [meal, ...others]: EaterBattle['meals'], next: Next) {
  if (!meal) {
    next();
    return;
  }
  const parts = landDrops(battle.field, meal.drops, EATER.topRows);
  emit(battle, { kind: 'burped', t: meal.t, parts });
  after(battle, eaterMs(battle, 'burp'), () => {
    placeDrops(battle.field, parts);
    snack(battle, parts.flat());
    settleField(battle, () => burp(battle, others, next));
  });
}

// упало прямо в открытую пасть: доел, иначе заказ стал бы невыполнимым
function snack(battle: EaterBattle, blocks: PlacedBlock[]) {
  const mouth = openMouth(battle),
    eaten = blocks.filter(({ x, y }) => touches([[x, y]], mouth));
  if (!eaten.length) return;
  takeBlocks(
    battle.field,
    eaten.map(({ x, y }): Point => [x, y]),
  );
  emit(battle, { kind: 'snacked', blocks: eaten });
}

// ---------- заказ ----------
const ORDERS = [EATER.last.order, { ...EATER.last.order, skip: 0 }];

// Путь к пасти проверяем вместе с тем, что вот-вот вылетит из живота: упавший кусок мог бы его закрыть.
// Угодившее прямо в пасть он доест, см. snack
function fieldAfterMeals({ field, meals }: EaterBattle, mouths: Point[]) {
  const later = copyField(field),
    parts = landDrops(
      field,
      meals.flatMap(meal => meal.drops),
      EATER.topRows,
    );
  placeDrops(
    later,
    parts.map(part => part.filter(({ x, y }) => !touches([[x, y]], mouths))),
  );
  return later;
}

function findOrder(battle: EaterBattle, sides: readonly Direction[]) {
  const targets = sides.map(side => ({ side, cells: mouthAt(battle, side) })),
    { queue } = battle,
    field = fieldAfterMeals(
      battle,
      targets.flatMap(target => target.cells),
    );
  if (!isLastBite(battle)) return pickOrder(field, queue, targets, EATER.order);
  // срок короткий, выбор мал: если больше нечего, просит и то, что выходит сейчас
  return ORDERS.reduce<ReturnType<typeof pickOrder>>(
    (found, rules) => found ?? pickOrder(field, queue, targets, rules),
    null,
  );
}

export function placeOrder(battle: EaterBattle, sides: readonly Direction[]) {
  const order = findOrder(battle, sides) ?? (isLastBite(battle) ? gnawOrder(battle) : null);
  Object.assign(battle, { rest: null, mustTurn: false });
  if (!order) {
    emit(battle, { kind: 'starved' });
    startRest(battle, EATER.rest.moves);
    return;
  }
  const { t, left, side } = order;
  Object.assign(battle, { side, order: { t, left }, ordersMade: battle.ordersMade + 1 });
  battle.spits = scatterDrops(
    battle.field,
    Array.from({ length: EATER.bite.cells }, () => ({ shape: DOT, look: 'junk' })),
  );
  emit(battle, { kind: 'ordered', t, side });
  // прыгнет сразу после кормления, поэтому место показывает вместе с заказом
  if (isLastBite(battle)) refreshSpot(battle);
  else battle.nextSpot = null;
}

// Закрыть пасть он уже не может: съедает всё, что над ней навалено, пока не откроется дорога
function gnawOrder(battle: EaterBattle) {
  const { field, body, queue } = battle;
  let order = null as ReturnType<typeof findOrder>;
  const blocks = gnawWay(field, sideMiddle(body, 'up'), EATER.last.gnaw, () => {
    order ??= findOrder(battle, ['up']);
    return order !== null;
  });
  order ??= findOrder(battle, ['up']);
  if (blocks.length) {
    emit(battle, { kind: 'gnawed', blocks });
    after(battle, eaterMs(battle, 'gnaw'));
  }
  return order ?? { t: queue.next[1].t, left: EATER.last.order.moves, side: 'up' as const };
}

export function orderIfHungry(battle: EaterBattle) {
  if (battle.order || battle.rest) return;
  const isStart = battle.ordersMade < EATER.order.upOrders && !battle.mustTurn;
  placeOrder(battle, isStart ? ['up'] : DIRECTIONS.filter(side => !battle.mustTurn || side !== battle.side));
}

export function enterEaterPhase(battle: EaterBattle) {
  if (battle.phase < LAST_PHASE) {
    after(battle, eaterMs(battle, 'transform'));
    return;
  }
  // отдых и старый заказ забыты: теперь пасть открыта всегда
  Object.assign(battle, { order: null, rest: null, nextSpot: null, spits: [] });
  after(battle, EATER_MS.unravel);
}

export const fakeBlocks = (cells: Point[], look: string): PlacedBlock[] =>
  cells.map(([x, y]) => ({ x, y, look, piece: NO_PIECE }));
