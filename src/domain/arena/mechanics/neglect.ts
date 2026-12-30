/** счётчик невнимания: кому давно не доставалось фигур */
import { keys } from '../../common/utils';

// сколько ходов подряд каждого обходили
export type Neglect<K extends string> = Record<K, number>;

// fed: кому достался этот ход; никому, значит счёт растёт у всех
export function countMove<K extends string>(neglect: Neglect<K>, fed: K[]) {
  for (const key of keys(neglect)) neglect[key] = fed.includes(key) ? 0 : neglect[key] + 1;
}

// кого обходили дольше всех; при равенстве решает порядок в among
export const mostNeglected = <K extends string>(neglect: Neglect<K>, among: K[]): K =>
  among.reduce((best, key) => (neglect[key] > neglect[best] ? key : best));
