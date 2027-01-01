/** сувениры в бою с легендой: динамит, кирка, ведро, вагонетка, магнит, кот, часы и ярость */
// Ход на них не тратится, счётчики босса стоят. Что где падает и кому достаётся удар, знает сам босс: Legend.souvenirs
import type { Point, ToolKey } from '../../types';
import { isColor } from '../../config/shared/piece-shapes';
import { MAGNET } from '../../config/shared/tool-effects';
import { BOSS_DAMAGE } from '../../config/modes/boss-fight';
import { SOUVENIR_MS as MS } from '../../config/modes/legend-souvenirs';
import { CAT_MEAL } from '../../config/modes/rogue-cat';
import { FURY, FURY_GAIN } from '../../config/modes/rogue-fury';
import { RELICS_POWER, UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { type AnyBattle, after, emit as tell } from '../../arena/battle';
import { vectorOf } from '../../arena/direction';
import { type PlacedBlock, isInside, rectCells, takeBlocks } from '../../arena/field';
import { type Flyer, makeRoom, queuedOf, tntFrom } from '../../arena/flight';
import { cellsOfLook, commonColors } from '../../arena/mechanics/color-groups';
import { swingPickaxe } from '../../arena/mechanics/pickaxe';
import {
  closeLanes,
  entryLayers,
  laneCells,
  perchedBlocks,
  pileUp,
  wallLayers,
} from '../../arena/mechanics/plots';
import { emit } from '../../events/events';
import { cat, legend, run } from '../../state/state';
import {
  bucketHoles,
  cartRows,
  dynamiteReach,
  hasCat,
  hasRelic,
  magnetColors,
  perkPower,
  pickaxeReach,
  toolKeys,
} from '../../rules/perks';
import { blastReward, tntDamage } from '../tools/bonuses';
import { furyBlasts, gainFury } from '../tools/fury';
import { canAfford, gainResources, payFor } from '../tools/stock';
import { fillHoles, flyingPieces, middleOf, strike } from './legend-field';
import { canRewind, freshMove, noteMove, rewindMove } from './run-clock';

const TNT_COLOR = '#ff5a4f'; // место посадки; сам динамит картинка узнаёт по isTnt
const rules = () => legend.logic!.souvenirs;
const cellsOf = (blocks: PlacedBlock[]) => blocks.map(({ x, y }): Point => [x, y]);

// бой, в котором сейчас можно что-то применить: фигура летит, анимаций нет
function readyBattle() {
  const { battle, stage, isPaused, isRun } = legend;
  if (!isRun || !battle || stage !== 'fight' || isPaused) return null;
  return battle.stage === 'flight' && battle.flyer && !battle.flyer.isTnt && !battle.steps.length
    ? battle
    : null;
}

export function applyLegendTool(k: ToolKey) {
  const battle = readyBattle();
  if (!battle) return;
  const refusal = refusalOf(battle, k);
  if (refusal) emit('bonus', refusal);
  else USES[k](battle);
}

function refusalOf(battle: AnyBattle, k: ToolKey) {
  if (!toolKeys().includes(k)) return 'Такого сувенира пока нет';
  if (k === 'pick' && rules().hasOwnPickaxe) return 'Здесь кирка на F: с сувениром она бьёт шире';
  if (!canAfford(k)) return 'Не хватает ресурсов';
  if (k === 'tnt') return rules().refusesTnt?.(battle) ?? null;
  return null;
}

const USES: Record<ToolKey, (battle: AnyBattle) => void> = {
  tnt: takeDynamite,
  pick: swing,
  bucket: pour,
  cart: sendCart,
  magnet: attract,
  rewind,
};

// Показать, что случилось, и дать боссу ответить: собрать ряды, уронить то, что осталось без опоры.
// Фигуру в полёте отодвигаем, если на её месте теперь блок
function finish(battle: AnyBattle, ms: number, filled: Point[] = []) {
  if (battle.status !== 'play') return;
  const isInFlight = battle.flyer !== null;
  after(battle, ms, () =>
    rules().settle(battle, filled, () => {
      if (!isInFlight) return;
      for (const flyer of flyingPieces(battle)) makeRoom(battle.field, flyer);
      if (battle.flyer) noteMove(battle);
    }),
  );
}

const show = (battle: AnyBattle, tool: string, gone: PlacedBlock[], filled: Point[] = []) =>
  tell(battle, { kind: 'tool', tool, gone, filled });

// то, что стояло над убранным, падает, если у этого босса вообще что-то падает само
function dropOver(battle: AnyBattle, gone: PlacedBlock[]) {
  if (!rules().isFloating) closeLanes(battle.field, rules().plots(battle), cellsOf(gone));
}

// ---------- динамит ----------
function takeDynamite(battle: AnyBattle) {
  const flyer = battle.flyer!;
  payFor('tnt');
  battle.queue.next.unshift(queuedOf(flyer)); // текущая фигура вернётся следующей
  Object.assign(battle, {
    flyer: tntFrom(battle.field, flyer, TNT_COLOR),
    fallTime: 0,
    landTime: 0,
    landMoves: 0,
  });
  tell(battle, { kind: 'spawned', flyer: { ...battle.flyer! } });
  emit('bonus', 'Динамит! Наведи и брось');
}

// взрыв вокруг блока, на который он упал
export function explode(battle: AnyBattle, { x, y, dir }: Flyer) {
  run.isRewound = false;
  if (rules().feedTnt?.(battle, [x, y])) return;
  const { field } = battle,
    [dx, dy] = vectorOf(dir),
    [centerX, centerY] = isInside(field, x + dx, y + dy) ? [x + dx, y + dy] : [x, y],
    reach = dynamiteReach(),
    side = 2 * reach + 1,
    gone = takeBlocks(field, rectCells(centerX - reach, centerY - reach, side, side));
  show(battle, 'tnt', gone, []);
  emit('bonus', 'Сломано блоков: ' + gone.length);
  gainFury(gone.length * FURY_GAIN.perDynamiteCell);
  gainResources(0, blastReward(gone.length));
  const painted = [...new Set(gone.map(({ look }) => look))]
    .filter(isColor)
    .flatMap(color => cellsOfLook(field, color));
  strike(battle, tntDamage(gone.length, painted.length), 'tnt', [centerX, centerY]);
  if (battle.status !== 'play') return;
  after(battle, MS.blast, () => dropOver(battle, gone));
  finish(battle, 0);
}

// ---------- кирка ----------
// целиться нечем: бьёт в ближайший блок на пути фигуры
function swing(battle: AnyBattle) {
  if (rules().knock?.(battle)) {
    payFor('pick');
    emit('bonus', 'Опоры больше нет');
    finish(battle, MS.pick);
    return;
  }
  const broken = swingPickaxe(battle.field, battle.flyer!, pickaxeReach());
  if (!broken.length) {
    emit('bonus', 'Под фигурой ломать нечего');
    return;
  }
  payFor('pick');
  show(battle, 'pick', broken);
  strike(battle, broken.length * perkPower('sharp', UPGRADES_POWER.sharp.damagePerCell), 'pick', [
    broken[0].x,
    broken[0].y,
  ]);
  finish(battle, MS.pick);
}

// ---------- ведро ----------
function pour(battle: AnyBattle) {
  const filled = fillHoles(battle, bucketHoles(), 'water');
  if (!filled.length) {
    emit('bonus', 'Пустот нет');
    return;
  }
  payFor('bucket');
  show(battle, 'bucket', [], filled);
  emit('bonus', 'Вода залила пустот: ' + filled.length);
  strike(
    battle,
    filled.length * perkPower('boil', UPGRADES_POWER.boil.damagePerHole),
    'bucket',
    middleOf(filled),
  );
  finish(battle, MS.flood, filled);
}

// ---------- вагонетка ----------
function sendCart(battle: AnyBattle) {
  const layersOf = rules().isCartAtEntry ? entryLayers : wallLayers,
    layers = layersOf(battle.field, rules().focus(battle), cartRows());
  if (!layers.length) {
    emit('bonus', 'Сносить пока нечего');
    return;
  }
  payFor('cart');
  const gone = takeBlocks(battle.field, layers.flat());
  show(battle, 'cart', gone);
  gainFury(FURY_GAIN.cart);
  strike(
    battle,
    layers.length * BOSS_DAMAGE.cartPerRow * (1 + perkPower('cargo', UPGRADES_POWER.cargo.damageShare)),
    'cart',
    middleOf(layers[0]),
  );
  if (battle.status !== 'play') return;
  after(battle, MS.cart, () => dropOver(battle, gone));
  finish(battle, 0);
}

// ---------- магнит ----------
function attract(battle: AnyBattle) {
  const { field } = battle,
    plot = rules().focus(battle),
    cells = plot.lanes.flatMap(lane => laneCells(field, plot, lane)),
    colors = commonColors(field, cells)
      .slice(0, magnetColors())
      .filter(({ blocks }) => blocks >= MAGNET.minBlocks);
  if (!colors.length) {
    emit('bonus', 'Стягивать нечего');
    return;
  }
  payFor('magnet');
  const gone: PlacedBlock[] = [],
    filled: Point[] = [];
  for (const { color } of colors) {
    const blocks = takeBlocks(
      field,
      plot.lanes
        .flatMap(lane => laneCells(field, plot, lane))
        .filter(([x, y]) => field.blocks[y][x]?.look === color),
    );
    dropOver(battle, blocks);
    gone.push(...blocks);
    filled.push(...pileUp(field, plot, color, blocks.length, MAGNET.maxPileColumns));
  }
  show(battle, 'magnet', gone, filled);
  emit('bonus', 'Магнит стянул блоков: ' + gone.length);
  strike(
    battle,
    gone.length * perkPower('spark', UPGRADES_POWER.spark.damagePerBlock),
    'magnet',
    middleOf(filled),
  );
  finish(battle, MS.magnet, filled);
}

// ---------- кот ----------
const annoyance = ({ holes, isOverHole, height, look }: ReturnType<typeof perchedBlocks>[number]) =>
  holes +
  (isOverHole ? CAT_MEAL.emptyBelowScore : 0) +
  (look === 'junk' && holes ? CAT_MEAL.junkScore : 0) +
  height * CAT_MEAL.heightScore;

export function feedLegendCat() {
  const battle = readyBattle();
  if (!battle) return;
  if (!hasCat()) {
    emit('bonus', 'Кота пока нет');
    return;
  }
  if (!cat.fish) {
    emit('bonus', 'Рыбы нет');
    return;
  }
  const eaten = takeBlocks(
    battle.field,
    perchedBlocks(battle.field, rules().plots(battle))
      .sort((a, b) => annoyance(b) - annoyance(a))
      .slice(0, hasRelic('gourmet') ? RELICS_POWER.gourmet.blocks : CAT_MEAL.blocks)
      .map(({ x, y }): Point => [x, y]),
  );
  if (!eaten.length) {
    emit('bonus', 'Коту нечего есть');
    return;
  }
  cat.fish--;
  show(battle, 'cat', eaten);
  emit('bonus', 'Ням! Кот съел блоков: ' + eaten.length);
  strike(battle, eaten.length * perkPower('claws', UPGRADES_POWER.claws.damagePerBlock), 'cat', [
    eaten[0].x,
    eaten[0].y,
  ]);
  finish(battle, MS.cat);
}

// ---------- часы ----------
function rewind(battle: AnyBattle) {
  if (!canRewind()) {
    emit('bonus', 'Отматывать нечего');
    return;
  }
  payFor('rewind');
  rewindMove(battle);
  noteMove(battle);
  legend.move = freshMove();
  show(battle, 'rewind', []);
  emit('bonus', 'Ход отмотан');
  after(battle, MS.rewind);
}

// ---------- ярость ----------
export function startLegendFury() {
  if (!readyBattle() || run.fury < FURY.full || run.furyLeft > 0) return;
  run.furyBlasts = furyBlasts();
  run.furyLeft = 1; // время не идёт: считаем фигуры, см. run-perks
  emit('bonus', 'ЯРОСТЬ!');
  emit('furyStarted');
}
