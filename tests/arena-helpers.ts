// Бой на арене для тестов правил: без картинки, время идёт сразу.
import { seededRandom, setRandomSource } from '../src/domain/common/random';
import type { AnyBattle } from '../src/domain/arena/battle';
import { type ArenaField, blockAt, isBody } from '../src/domain/arena/field';
import { type Legend, createBattle, jumpToPhase, lockFlyer, tickBattle } from '../src/domain/arena/legend';
import { launch } from '../src/domain/arena/flight';
import type { Direction } from '../src/domain/arena/direction';

const FRAME_MS = 1000 / 60;
const MAX_FRAMES = 60_000; // бой завис: тест должен упасть, а не крутиться вечно

// ход босса доигран: новая фигура в полёте или бой окончен
export function settle<B extends AnyBattle>(legend: Legend<B>, battle: B) {
  for (let i = 0; i < MAX_FRAMES; i++) {
    if (battle.status !== 'play' || (battle.stage === 'flight' && !battle.steps.length)) return battle;
    tickBattle(legend, battle, FRAME_MS);
  }
  throw new Error('Бой не дошёл до следующей фигуры');
}

export function startBattle<B extends AnyBattle>(legend: Legend<B>, { phase = 0, seed = 1 } = {}) {
  setRandomSource(seededRandom(seed));
  const battle = createBattle(legend);
  if (phase) jumpToPhase(legend, battle, phase);
  return settle(legend, battle);
}

// уложить фигуру в точное место и доиграть ход; m прямо в клетках поля
export function putAndSettle<B extends AnyBattle>(
  legend: Legend<B>,
  battle: B,
  t: number,
  x: number,
  y: number,
  dir: Direction = 'down',
) {
  const id = battle.flyer?.id ?? battle.queue.made++;
  battle.flyer = { ...launch(battle.field, t, '#38c6ea', id, dir), x, y };
  battle.stage = 'flight';
  lockFlyer(legend, battle);
  return settle(legend, battle);
}

// поле рисунком: '.' пусто, 'B' босс, '#' блок
export const drawnField = (field: ArenaField) =>
  Array.from({ length: field.height }, (_, y) =>
    Array.from({ length: field.width }, (__, x) =>
      isBody(field, x, y) ? 'B' : blockAt(field, x, y) ? '#' : '.',
    ).join(''),
  );
