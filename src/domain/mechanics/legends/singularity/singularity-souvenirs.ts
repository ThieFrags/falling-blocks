/** Сингулярность и сувениры: у каждой грани своё притяжение, само ничего не падает */
import type { Point } from '../../../types';
import { DIRECTIONS, type Direction, isSideways } from '../../../arena/direction';
import { isFree } from '../../../arena/field';
import type { Harvest, LegendSouvenirs } from '../../../arena/legend';
import { shellCells } from '../../../arena/mechanics/core-body';
import { touches } from '../../../arena/mechanics/piece-reach';
import { type Plot, entryEdge } from '../../../arena/mechanics/plots';
import { settle } from './singularity-damage';
import type { SingularityBattle } from './singularity-state';

// столбцы, по которым летят к этой грани
const plotOf = ({ field, core }: SingularityBattle, dir: Direction): Plot => ({
  dir,
  lanes: Array.from({ length: core.size }, (_, i) => (isSideways(dir) ? core.y : core.x) + i),
  start: entryEdge(field, dir),
});

// Грани здесь вместо рядов, оболочка это сразу четыре
function harvest(event: SingularityBattle['events'][number]): Harvest | null {
  if (event.kind === 'faceDischarged')
    return { lines: event.faces.length, blocks: event.faces.flatMap(face => face.blocks) };
  if (event.kind === 'choked') return { lines: 1, blocks: event.blocks };
  if (event.kind === 'shellBurst') return { lines: DIRECTIONS.length, blocks: event.blocks };
  return null;
}

// последнюю клетку контура закрывает только фигура: оболочка бьёт слишком сильно для ведра
function canFlood({ field, core }: SingularityBattle, cell: Point) {
  const open = shellCells(core).filter(([x, y]) => isFree(field, x, y));
  return open.length > 1 || !touches([cell], open);
}

export const SINGULARITY_SOUVENIRS: LegendSouvenirs<SingularityBattle> = {
  plots: battle => DIRECTIONS.map(dir => plotOf(battle, dir)),
  focus: battle => plotOf(battle, battle.flyer?.dir ?? 'down'),
  isFloating: true,
  isCartAtEntry: true,
  settle,
  canFlood,
  harvest,
};
