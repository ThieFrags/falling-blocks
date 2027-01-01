/** этажи забега: сколько их, кто ждёт на этаже и по какому этажу считать цены */
import { keys } from '../common/utils';
import { LEGEND_FLOORS, RUN_FLOORS } from '../config/modes/rogue-floors';
import { BOSSES, BOSS_ORDER } from '../content/bosses';
import { LEGEND_NAMES } from '../content/legends';
import type { Run } from '../types';
import { run } from '../state/state';

// в «Подъёме» встречаются все: сначала обычные боссы, потом легенды
const CLIMB_BOSS_FLOORS = BOSS_ORDER.length;
const CLIMB_LEGEND_FLOORS = keys(LEGEND_NAMES).length;

export const ROGUE_FLOORS = RUN_FLOORS + LEGEND_FLOORS;
export const CLIMB_FLOORS = CLIMB_BOSS_FLOORS + CLIMB_LEGEND_FLOORS;

// сколько обычных боссов получает новый забег
export const newBossFloors = (isClimb: boolean) => (isClimb ? CLIMB_BOSS_FLOORS : RUN_FLOORS);

// Забег можно дать и сохранённый, а не тот, что идёт
type Route = Pick<Run, 'climb' | 'bosses'>;
type Floor = Pick<Run, 'floor' | 'bosses' | 'legends'>;

// обычные боссы кончаются Королём, за ним легенды
export const bossFloors = (of: Pick<Run, 'bosses'> = run) => of.bosses.length;

// «Подъём», начатый, когда в нём было шесть этажей: доигрывается по-старому, до Короля
export const isShortClimb = (of: Route = run) => of.climb && bossFloors(of) === RUN_FLOORS;

export function legendFloors(of: Route = run) {
  if (!of.climb) return LEGEND_FLOORS;
  return isShortClimb(of) ? 0 : CLIMB_LEGEND_FLOORS;
}

export const runFloors = (of: Route = run) => bossFloors(of) + legendFloors(of);

// легенда этого этажа; null: здесь обычный босс
export const floorLegend = (of: Floor = run) => of.legends[of.floor - bossFloors(of) - 1] ?? null;

export const isLegendFloor = () => floorLegend() !== null;

export function floorBossName(of: Floor = run) {
  const legend = floorLegend(of);
  return legend ? LEGEND_NAMES[legend] : BOSSES[of.bosses[of.floor - 1]].name;
}

// Цены растут вместе с доходом. На этажах легенд ресурсы взять негде, поэтому и цены стоят
export const priceFloor = () => Math.min(run.floor, newBossFloors(run.climb));
