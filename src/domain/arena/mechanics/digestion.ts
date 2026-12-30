/** возврат съеденного: через несколько ходов фигура падает обратно в изменённом виде */
import type { Point } from '../../types';
import type { ArenaField } from '../field';
import { type ColumnDrop, scatterDrops } from './column-drops';

export interface Meal {
  t: number; // что съедено, номер в SHAPES
  look: string;
  left: number; // укладок до возврата
  drops: ColumnDrop[]; // места падения известны сразу
}

export const digest = (
  field: ArenaField,
  { t, look }: Pick<Meal, 't' | 'look'>,
  leftovers: Point[][][], // во что превращается каждая фигура
  moves: number,
): Meal => ({
  t,
  look,
  left: moves,
  drops: scatterDrops(
    field,
    leftovers[t].map(shape => ({ shape, look })),
  ),
});

// прошёл ход: что пора возвращать и что ещё переваривается
export function ripenMeals(meals: Meal[]) {
  for (const meal of meals) meal.left--;
  return { due: meals.filter(meal => meal.left <= 0), rest: meals.filter(meal => meal.left > 0) };
}
