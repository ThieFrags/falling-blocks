/** этажи забега: сколько их, кто ждёт на этаже и по какому этажу считать цены */
import { LEGEND_FLOORS, RUN_FLOORS } from '../config/modes/rogue-floors';
import { BOSSES } from '../content/bosses';
import { LEGEND_NAMES } from '../content/legends';
import type { Run } from '../types';
import { run } from '../state/state';

// в «Подъёме» легенд пока нет
export const ROGUE_FLOORS = RUN_FLOORS + LEGEND_FLOORS;
export const runFloors = (of: Pick<Run, 'climb'> = run) => (of.climb ? RUN_FLOORS : ROGUE_FLOORS);

// Забег можно дать и сохранённый, а не тот, что идёт
type Floor = Pick<Run, 'floor' | 'bosses' | 'legends'>;

// легенда этого этажа; null: здесь обычный босс
export const floorLegend = (of: Floor = run) => of.legends[of.floor - RUN_FLOORS - 1] ?? null;

export const isLegendFloor = () => floorLegend() !== null;

export function floorBossName(of: Floor = run) {
  const legend = floorLegend(of);
  return legend ? LEGEND_NAMES[legend] : BOSSES[of.bosses[of.floor - 1]].name;
}

// Цены растут вместе с доходом. На этажах легенд ресурсы взять негде, поэтому и цены стоят
export const priceFloor = () => Math.min(run.floor, RUN_FLOORS);
