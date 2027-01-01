/** ответ на сувениры у босса без своих законов поля: всё падает вниз, полные ряды сгорают */
import type { LegendSouvenirs } from '../legend';
import { clearRows } from './clear-rows';
import { wholeField } from './plots';

export const PLAIN_SOUVENIRS: LegendSouvenirs = {
  plots: ({ field }) => [wholeField(field)],
  focus: ({ field }) => wholeField(field),
  settle: (battle, _filled, done) => clearRows(battle, { done }),
};
