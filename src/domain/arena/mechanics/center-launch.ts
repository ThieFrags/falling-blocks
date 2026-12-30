/** фигура появляется посреди поля и ждёт: игрок ставит её над столбцом и отправляет вверх или вниз */
import type { AnyBattle } from '../battle';
import type { ArenaField } from '../field';
import { type Flyer, landingOf, launch } from '../flight';
import type { QueuedPiece } from '../piece-queue';
import { type Side, middleRow } from './split-field';

const TURNS = 4;

export interface CenterWait {
  left: number; // мс до того, как фигура полетит сама
  limit: number;
}

export function launchAtCenter(field: ArenaField, { t, look, id }: QueuedPiece, side: Side): Flyer {
  const flyer = launch(field, t, look, id, side),
    rows = [...flyer.m.keys()].filter(j => flyer.m[j].some(Boolean));
  return { ...flyer, y: middleRow(field) - Math.ceil(rows.length / 2) - rows[0] };
}

// Та же фигура, но летит в эту сторону. Поворот считается от входа, поэтому при смене стороны меняется и он
export const aimed = (flyer: Flyer, side: Side): Flyer =>
  flyer.dir === side ? flyer : { ...flyer, dir: side, turns: (flyer.turns + 2) % TURNS };

export const landingAt = (field: ArenaField, flyer: Flyer, side: Side) =>
  landingOf(field, aimed(flyer, side));

// Звать каждый кадр, пока фигура ждёт; паузу между рядами на это время сделать бесконечной.
// true: время вышло, пора отправлять
export function holdAtCenter(battle: AnyBattle, wait: CenterWait, dt: number) {
  Object.assign(battle, { fallTime: 0, landTime: 0 }); // под ней может быть опора, но она ещё не легла
  wait.left = Math.max(0, wait.left - dt);
  return !wait.left;
}
