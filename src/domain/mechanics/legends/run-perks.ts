/** причмочки в бою с легендой: что они делают в каждой точке арены */
// Босс общий с «Битвой», поэтому всё, что есть только в забеге, живёт здесь. Договор: arena/perks.
// Поле причмочки не трогают: цвет, радуга, юла и ярость только бьют
import type { Point } from '../../types';
import { COMBO_FROM_MOVES } from '../../config/shared/score-points';
import { PIECE } from '../../config/shared/piece-shapes';
import { RESOURCE_INCOME } from '../../config/shared/resource-income';
import { BOSS_DAMAGE } from '../../config/modes/boss-fight';
import { LEGEND_PERKS } from '../../config/modes/legend-souvenirs';
import { FURY, FURY_GAIN } from '../../config/modes/rogue-fury';
import { RELICS_POWER, TROPHIES_POWER, UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { type AnyBattle, emit as tell } from '../../arena/battle';
import { type Flyer, RAINBOW_LOOK, isTwisted } from '../../arena/flight';
import type { Harvest, Legend } from '../../arena/legend';
import { rowDamage } from '../../arena/mechanics/clear-rows';
import {
  cellsOfLook,
  colorGroups,
  commonColors,
  dimBlocks,
  withTouching,
} from '../../arena/mechanics/color-groups';
import { sinkBlocks } from '../../arena/mechanics/sink-blocks';
import type { BattlePerks } from '../../arena/perks';
import { emit } from '../../events/events';
import { game, legend, run } from '../../state/state';
import { rainbowDamage, stickCombo } from '../../rules/fusions';
import {
  clusterSize,
  colorOf,
  damageShare,
  fallShare,
  hasCat,
  hasRelic,
  hasTrophy,
  holdsPerPiece,
  perk,
  perkPower,
  pickaxeReach,
  rollRainbow,
  toolKeys,
} from '../../rules/perks';
import { lockDelay } from '../../engine/landing';
import { catchFish } from '../field/cat';
import { growAcorn } from '../rewards/trophies';
import { spendLegendHeart } from '../run/run-end';
import { blastReward } from '../tools/bonuses';
import { furyBlasts, gainFury, resetFury } from '../tools/fury';
import { gainResources } from '../tools/stock';
import { flyingPieces, isBusy, middleOf, strike } from './legend-field';
import { forgetMoves, freshMove, keepMove, noteMove } from './run-clock';
import { explode } from './souvenirs';

// удары, в которых считаются ряды и грани: их усиливают «Тяжёлые ряды»
const LINE_SOURCES = ['rows', 'collapse', 'face', 'shell'];
// столько рядов дают за ход «Бешеная юла» и «Разгон»
const EXTRA_ROWS = 1;

const isRaging = () => run.furyLeft > 0;

// «Желейный друг»
function melt(battle: AnyBattle, placed: Point[], { dir }: Flyer) {
  const { places, sunk } = sinkBlocks(battle.field, placed, dir, isBusy(battle));
  if (sunk) {
    tell(battle, { kind: 'tool', tool: 'jelly', gone: [], filled: places });
    emit('bonus', 'Желе затекло в пустоты: ' + sunk);
  }
  return places;
}

function burnColors(battle: AnyBattle) {
  const { field } = battle,
    groups = colorGroups(field, clusterSize());
  if (!groups.length) return;
  const cells = hasRelic('spread') ? withTouching(field, groups.flat()) : groups.flat(),
    power = 1 + perkPower('paint', UPGRADES_POWER.paint.powerShare);
  dimBlocks(field, cells);
  tell(battle, { kind: 'dimmed', cells });
  emit('bonus', 'Цвет ударил босса! Блоков: ' + cells.length);
  gainResources(RESOURCE_INCOME.perColorBlast, blastReward(cells.length));
  gainFury(cells.length * FURY_GAIN.perBlastCell);
  strike(battle, cells.length * BOSS_DAMAGE.clusterPerCell * power, 'color', middleOf(groups[0]));
}

function burnRainbows(battle: AnyBattle) {
  const { rainbows } = legend.move;
  if (!rainbows.length) return;
  const common = (skip: string[] = []) =>
    commonColors(battle.field).find(({ color }) => !skip.includes(color))?.color;
  const targets = new Set(rainbows.map(color => color || common()));
  if (hasRelic('twins')) targets.add(common([...targets].filter(color => color !== undefined)));
  legend.move.rainbows = [];
  for (const color of targets) {
    const cells = color ? cellsOfLook(battle.field, color) : [];
    if (!cells.length) continue;
    dimBlocks(battle.field, cells);
    tell(battle, { kind: 'dimmed', cells });
    emit('bonus', 'Радуга! Ударило блоков: ' + cells.length);
    strike(battle, cells.length * rainbowDamage(), 'color', middleOf(cells));
  }
}

function harvest({ lines, blocks }: Harvest) {
  const { move } = legend;
  move.lines = lines;
  for (const { look } of blocks)
    if (look.startsWith(RAINBOW_LOOK)) move.rainbows.push(look.slice(RAINBOW_LOOK.length));
  game.lines += lines;
  gainResources(
    lines * RESOURCE_INCOME.perRow,
    lines * perkPower('pockets', UPGRADES_POWER.pockets.resourcesPerRow),
  );
  gainFury(lines * FURY_GAIN.perRow);
  growAcorn();
  if (hasCat()) catchFish();
}

// комбо здесь это ходы подряд, в которые боссу досталось
function countCombo(battle: AnyBattle) {
  const bonusCombo = stickCombo(legend.move.isStick);
  game.combo += bonusCombo;
  if (!legend.move.hasHit) {
    if (!bonusCombo && ++game.dryMoves > UPGRADES_POWER.rhythm.emptyPieces * perk('rhythm')) game.combo = 0;
    return;
  }
  game.dryMoves = 0;
  if (++game.combo < COMBO_FROM_MOVES) return;
  const isRunUp = game.combo >= RELICS_POWER.runup.fromCombo && hasRelic('runup');
  emit('bonus', 'Комбо ×' + game.combo);
  gainFury(game.combo * FURY_GAIN.perComboMove * (hasTrophy('monkey') ? TROPHIES_POWER.monkey.comboFury : 1));
  strike(battle, game.combo * BOSS_DAMAGE.comboPerMove + (isRunUp ? rowDamage(EXTRA_ROWS) : 0), 'combo');
}

function countTwist(battle: AnyBattle) {
  if (!legend.move.isTwist || !legend.move.lines) return;
  emit('bonus', 'T-spin!');
  gainFury(FURY_GAIN.tSpin);
  strike(battle, BOSS_DAMAGE.tSpin + (hasRelic('spinner') ? rowDamage(EXTRA_ROWS) : 0), 'spin');
}

// на легендах ярость считает фигуры, а не время
function spendFury() {
  if (!isRaging()) return;
  if (--run.furyBlasts <= 0) resetFury();
  else run.fury = (run.furyBlasts / furyBlasts()) * FURY.full;
}

export function createRunPerks(logic: Legend): BattlePerks {
  legend.move = freshMove();
  forgetMoves();
  Object.assign(game, { combo: 0, dryMoves: 0 });
  if (isRaging()) resetFury(); // недогоревшая в комнате
  gainResources(perk('toolbox') * UPGRADES_POWER.toolbox.resources);

  return {
    spendHeart: spendLegendHeart,

    damage(battle, points, source) {
      const isHeavy = legend.move.lines > 1 && LINE_SOURCES.includes(source);
      return (
        points *
        (1 + damageShare(battle)) *
        (isHeavy ? 1 + perkPower('heavy', UPGRADES_POWER.heavy.powerShare) : 1) *
        (isRaging() ? LEGEND_PERKS.furyPower : 1)
      );
    },

    seen(_battle, event) {
      const found = event.kind === 'cleared' ? event : logic.souvenirs.harvest?.(event);
      if (found) harvest(found);
      else if (event.kind === 'locked') keepMove();
      else if (event.kind === 'damaged') {
        legend.move.hasHit = run.hasHit = true;
        run.quietPieces = -1;
      } else if (event.kind === 'phase') {
        gainResources(0, perkPower('snack', UPGRADES_POWER.snack.resources));
        forgetMoves();
      } else if (event.kind === 'rescued') forgetMoves();
    },

    dress(piece, queue) {
      run.made++;
      if (hasRelic('stick') && run.made % RELICS_POWER.stick.every === 0) {
        queue.bag.push(piece.t); // вытянутая из мешка подождёт
        piece.t = PIECE.I;
      }
      piece.look = colorOf(piece.t);
      const mark = rollRainbow();
      if (mark >= 0) piece.mark = mark;
      if (hasRelic('friend') && run.made % RELICS_POWER.friend.every === 0) piece.isJelly = true;
    },

    landed(battle, placed, flyer) {
      legend.move.isTwist ||= battle.isSpun && isTwisted(battle.field, flyer);
      legend.move.isStick ||= flyer.t === PIECE.I;
      const places = flyer.isJelly ? melt(battle, placed, flyer) : placed;
      if (!flyingPieces(battle).length) burnColors(battle);
      return places;
    },

    tntLanded: explode,

    pickaxeReach: () => (toolKeys().includes('pick') ? pickaxeReach() : null),
    picked: (battle, broken) =>
      strike(battle, broken.length * perkPower('sharp', UPGRADES_POWER.sharp.damagePerCell), 'pick', [
        broken[0].x,
        broken[0].y,
      ]),

    moveStarted(battle) {
      legend.move.isSaved = false;
      noteMove(battle);
    },

    moveFinished(battle) {
      burnRainbows(battle);
      countTwist(battle);
      countCombo(battle);
      run.quietPieces++;
      run.isRewound = false;
      spendFury();
      legend.move = freshMove();
    },

    fallShare,
    landingMs: lockDelay,
    holdsPerPiece,
  };
}
