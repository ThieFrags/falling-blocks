/** этажи забега: сколько их, кто ждёт на этаже и по какому этажу считать цены */
import { LEGEND_FLOORS, RUN_FLOORS } from '../config/modes/rogue-floors';
import { BOSSES } from '../content/bosses';
import { LEGEND_NAMES } from '../content/legends';
import { run } from '../state/state';

// в «Подъёме» легенд пока нет
export const ROGUE_FLOORS = RUN_FLOORS + LEGEND_FLOORS;
export const runFloors = () => (run.climb ? RUN_FLOORS : ROGUE_FLOORS);

// легенда этого этажа; null: здесь обычный босс
export const floorLegend = () => run.legends[run.floor - RUN_FLOORS - 1] ?? null;

export const isLegendFloor = () => floorLegend() !== null;

export function floorBossName() {
  const legend = floorLegend();
  return legend ? LEGEND_NAMES[legend] : BOSSES[run.bosses[run.floor - 1]].name;
}

// Цены растут вместе с доходом. На этажах легенд ресурсы взять негде, поэтому и цены стоят
export const priceFloor = () => Math.min(run.floor, RUN_FLOORS);
