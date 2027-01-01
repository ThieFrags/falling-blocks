/** «Часы» в бою с легендой: снимок каждого хода и отмотка */
import type { LegendMove } from '../../types';
import { pick } from '../../common/utils';
import { REWIND_MOVES } from '../../config/shared/tool-effects';
import type { AnyBattle } from '../../arena/battle';
import { restore, snapshotOf } from '../../arena/snapshot';
import { cat, game, legend, run } from '../../state/state';

export const freshMove = (): LegendMove => ({
  hasHit: false,
  lines: 0,
  rainbows: [],
  isTwist: false,
  isStick: false,
  isSaved: false,
});

// Отматывается всё, что дал ход: поле, здоровье босса, комбо и ярость. Потраченное и добытое остаётся
const record = (battle: AnyBattle) => ({
  battle: snapshotOf(battle),
  game: pick(game, ['combo', 'dryMoves', 'lines', 'rainbowDry']),
  run: pick(run, ['hasHit', 'quietPieces', 'made', 'fury', 'furyLeft', 'furyBlasts']),
});

// Звать в начале хода и после каждого сувенира: он остаётся сделанным, даже если ход отмотают
export const noteMove = (battle: AnyBattle) => void (legend.clock.now = record(battle));

// фигура легла: ход теперь в прошлом
export function keepMove() {
  const { now, past } = legend.clock;
  if (!now || legend.move.isSaved) return;
  legend.move.isSaved = true;
  past.push(now);
  if (past.length > REWIND_MOVES) past.shift();
}

// в прошлую фазу и до потерянного сердца не вернуться
export const forgetMoves = () => void Object.assign(legend.clock, { now: null, past: [] });

export const canRewind = () => legend.clock.past.length > 0;

export function rewindMove(battle: AnyBattle) {
  const last = legend.clock.past.pop();
  if (!last) return;
  restore(battle, last.battle);
  Object.assign(game, last.game);
  Object.assign(run, last.run, { isRewound: true });
  cat.linesAt = Math.min(cat.linesAt, game.lines);
  if (run.acornAt !== undefined) run.acornAt = Math.min(run.acornAt, game.lines);
}
