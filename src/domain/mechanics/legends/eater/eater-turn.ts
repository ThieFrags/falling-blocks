/** Пожиратель фигур: ход босса, собранный из механик арены */
import type { Point } from '../../../types';
import { EATER, EATER_LEFTOVERS, EATER_MS } from '../../../config/modes/legend-eater';
import { after, emit, hit } from '../../../arena/battle';
import { DIRECTIONS, type Direction } from '../../../arena/direction';
import { NO_PIECE, type PlacedBlock, takeBlocks } from '../../../arena/field';
import type { Flyer } from '../../../arena/flight';
import { biteBlocks } from '../../../arena/mechanics/bite-blocks';
import { breakOut } from '../../../arena/mechanics/break-out';
import { hardenBud, pickBud, shedGrowths } from '../../../arena/mechanics/body-growth';
import { bodyCenter } from '../../../arena/mechanics/body-in-field';
import { canStand, isSupported, moveBody, pickSpot } from '../../../arena/mechanics/body-jump';
import { clearRows } from '../../../arena/mechanics/clear-rows';
import { landDrops, placeDrops, scatterDrops } from '../../../arena/mechanics/column-drops';
import { digest, ripenMeals } from '../../../arena/mechanics/digestion';
import { takePiece } from '../../../arena/mechanics/feeding';
import { pickOrder } from '../../../arena/mechanics/piece-order';
import { touches } from '../../../arena/mechanics/piece-reach';
import { isCaught, trapMarks } from '../../../arena/mechanics/side-trap';
import { DIGEST_PHASE, type EaterBattle, mouthAt, openMouth } from './eater-state';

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
export function eat(battle: EaterBattle, blocks: PlacedBlock[], { t, look }: Pick<Flyer, 't' | 'look'>) {
  const isRight = battle.order?.t === t;
  emit(battle, { kind: 'swallowed', blocks, t, look, isRight });
  after(battle, EATER_MS.swallow, () => {
    if (isRight) enjoy(battle);
    else sulk(battle);
    if (battle.status !== 'play') return;
    // съеденное начнёт перевариваться со следующего хода
    const fresh =
      battle.phase >= DIGEST_PHASE
        ? [digest(battle.field, { t, look }, EATER_LEFTOVERS, EATER.digestMoves)]
        : [];
    after(battle, isRight ? EATER_MS.choke : EATER_MS.grimace, () =>
      ripen(battle, () => {
        battle.meals.push(...fresh);
        // после удачного кормления босс ход пропускает
        if (!isRight) passMove(battle);
      }),
    );
  });
}

function enjoy(battle: EaterBattle) {
  const cells = shedGrowths(battle.field, battle.body);
  battle.bud = null;
  if (cells.length) emit(battle, { kind: 'shed', cells });
  battle.order = null;
  hit(battle, EATER.damage.feed, 'feed', bodyCenter(battle.body));
  if (battle.status === 'play') startRest(battle, EATER.rest.moves + EATER.rest.fedBonus);
}

function sulk(battle: EaterBattle) {
  const { field, body, side, order } = battle;
  battle.bud = pickBud(field, body, { max: EATER.maxGrowths, topRows: EATER.topRows, keepSide: side });
  if (battle.bud) emit(battle, { kind: 'budded', cell: [body.x + battle.bud[0], body.y + battle.bud[1]] });
  else if (order) order.left = 1; // расти некуда: этот ход и сорвёт заказ
}

// ---------- ход прошёл ----------
function passMove(battle: EaterBattle) {
  if (battle.order && --battle.order.left <= 0) missOrder(battle);
  else if (battle.rest) {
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
  after(battle, EATER_MS.bite, () => {
    // сколько откусил, столько и выплюнул
    const landed = landDrops(battle.field, battle.spits.slice(0, blocks.length), EATER.topRows);
    battle.spits = [];
    emit(battle, { kind: 'spat', blocks: landed.flat() });
    after(battle, landed.length ? EATER_MS.spit : 0, () => {
      placeDrops(battle.field, landed);
      startRest(battle, EATER.rest.moves);
      settleField(battle, nothing);
    });
  });
}

// ---------- прыжок и ловушка ----------
export function jump(battle: EaterBattle, to: Point | null) {
  const { field, body } = battle,
    from: Point = [body.x, body.y];
  Object.assign(battle, { rest: null, nextSpot: null, bud: null });
  if (!to || !canStand(field, body, to, EATER.topRows)) {
    battle.mustTurn = true;
    emit(battle, { kind: 'stayed' });
    after(battle, EATER_MS.stay);
    return;
  }
  moveBody(field, body, to);
  emit(battle, { kind: 'jumped', from, to });
  after(battle, EATER_MS.jump);
}

export function springTrap(battle: EaterBattle, next: Next) {
  const { field, body } = battle;
  emit(battle, { kind: 'trapped', cells: trapMarks(field, body).map(mark => mark.cell) });
  after(battle, EATER_MS.trap, () => {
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
  refreshSpot(battle);
  jump(battle, battle.nextSpot);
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
  after(battle, EATER_MS.burp, () => {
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
export function placeOrder(battle: EaterBattle, sides: readonly Direction[]) {
  const targets = sides.map(side => ({ side, cells: mouthAt(battle, side) })),
    order = pickOrder(battle.field, battle.queue, targets, EATER.order);
  Object.assign(battle, { rest: null, nextSpot: null, mustTurn: false });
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
}

export function orderIfHungry(battle: EaterBattle) {
  if (battle.order || battle.rest) return;
  const isStart = battle.ordersMade < EATER.order.upOrders && !battle.mustTurn;
  placeOrder(battle, isStart ? ['up'] : DIRECTIONS.filter(side => !battle.mustTurn || side !== battle.side));
}

export const fakeBlocks = (cells: Point[], look: string): PlacedBlock[] =>
  cells.map(([x, y]) => ({ x, y, look, piece: NO_PIECE }));
