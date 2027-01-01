/** Архитектор и сувениры: кирка сносит опору, остальное обваливается само */
import { emit } from '../../../arena/battle';
import { type ArenaField, blockAt, cellIndex, isInside } from '../../../arena/field';
import { flyerCells } from '../../../arena/flight';
import type { LegendSouvenirs } from '../../../arena/legend';
import { wholeField } from '../../../arena/mechanics/plots';
import { type ArchitectBattle, type Work, applyWork, settleTurn } from './architect-works';

// через сколько клеток вниз первое препятствие и опора ли это
function firstObstacle(field: ArenaField, x: number, y: number) {
  for (let far = 0; ; far++) {
    if (isInside(field, x, y + far) && field.ledges.has(cellIndex(field, x, y + far)))
      return { far, isLedge: true };
    if (y + far + 1 >= field.height) return { far: Infinity, isLedge: false };
    if (blockAt(field, x, y + far + 1)) return { far, isLedge: false };
  }
}

// Опора на пути фигуры ближе блока: сносим её целиком, вместе с приёмами, которые были о ней
function knock(battle: ArchitectBattle) {
  const { field, flyer, deck } = battle;
  if (!flyer || !deck.length) return false;
  const [nearest] = flyerCells(flyer)
    .map(([x, y]) => firstObstacle(field, x, y))
    .sort((a, b) => a.far - b.far || Number(a.isLedge) - Number(b.isLedge));
  if (!nearest.isLedge) return false;
  const work: Work = { kind: 'demolish', cells: deck };
  battle.deck = applyWork(field, work, deck);
  battle.plan = battle.plan.filter(({ work: { kind } }) => kind !== 'demolish' && kind !== 'bridge');
  emit(battle, { kind: 'worked', work, deck: battle.deck });
  return true;
}

export const ARCHITECT_SOUVENIRS: LegendSouvenirs<ArchitectBattle> = {
  plots: ({ field }) => [wholeField(field)],
  focus: ({ field }) => wholeField(field),
  isFloating: true, // фигуры падают кусками, см. collapse
  settle: (battle, _filled, done) => settleTurn(battle, 'rows', done),
  knock,
};
