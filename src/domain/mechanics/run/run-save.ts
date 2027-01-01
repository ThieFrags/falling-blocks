/** сохранение забега на начало этажа и то, что после загрузки не повторяется */
import type { Game, LiveRunKey, ModeKey, Piece, Run, SavedGameKey, SavedRun } from '../../types';
import { withRandom } from '../../common/random';
import { keys } from '../../common/utils';
import { DIFFICULTIES } from '../../config/shared/difficulty-levels';
import { SHAPES } from '../../config/shared/piece-shapes';
import { BOSSES } from '../../content/bosses';
import { FLOOR_CURSES, RELICS, SOUVENIRS, UPGRADES } from '../../content/cards';
import { FUSIONS } from '../../content/fusions';
import { CLIMB_STEPS } from '../../content/climb';
import { LEGEND_NAMES } from '../../content/legends';
import { clock } from '../../ports/ports';
import { loadJson, save } from '../../ports/saves';
import { cat, choice, climb, game, progress, run, tools } from '../../state/state';
import { climbRules } from '../../rules/climb';
import { bossFloors, isShortClimb, legendFloors, newBossFloors, runFloors } from '../../rules/run-floors';

// Формат поменялся так, что старый забег не продолжить: прибавить единицу, и старые сохранения пропадут тихо.
const SAVE_VERSION = 1;

const keyOf = (isClimb: boolean) => (isClimb ? 'run-climb' : 'run-rogue');

// Сохраняем всё, кроме перечисленного: новое поле забега попадёт в сохранение само.
const LIVE: Record<LiveRunKey, true> = {
  active: true,
  phase: true,
  type: true,
  goal: true,
  reward: true,
  shelf: true,
  history: true,
  rules: true,
  startedAt: true,
  checkpoint: true,
};
const GAME_KEYS: SavedGameKey[] = [
  'score',
  'lines',
  'pieces',
  'piece',
  'queue',
  'bag',
  'held',
  'rainbowDry',
  'combo',
  'dryMoves',
];

const lastingKeys = () => keys(run).filter(key => !(key in LIVE));
const pick = <T extends object, K extends keyof T>(from: T, list: K[]) =>
  Object.fromEntries(list.map(key => [key, from[key]])) as Pick<T, K>;

// начало этажа: поле пустое, комната ещё не выбрана
export function saveRun() {
  run.workshop ??= { ...climb.levels };
  run.checkpoint = { paid: run.shards, claimed: [], rolls: {} };
  const saved: SavedRun = {
    version: SAVE_VERSION,
    run: pick(run, lastingKeys()) as SavedRun['run'],
    game: pick<Game, SavedGameKey>(game, GAME_KEYS),
    tools: pick(tools, ['stock', 'change', 'bag']),
    cat,
    spins: progress.count.spin ?? 0,
    elapsedMs: clock.now() - run.startedAt,
    checkpoint: run.checkpoint,
  };
  save(keyOf(run.climb), JSON.stringify(saved));
}

export const dropRun = () => save(keyOf(run.climb), '');

// сам забег остаётся на начале этажа, меняется только то, что уже случилось
function saveCheckpoint() {
  const saved = loadJson(keyOf(run.climb));
  if (isTable(saved)) save(keyOf(run.climb), JSON.stringify({ ...saved, checkpoint: run.checkpoint }));
}

// забег, который можно продолжить в режиме mode; null: его нет, он сломан или от старой версии
export function savedRun(mode: ModeKey): SavedRun | null {
  if (mode !== 'rogue' && mode !== 'climb') return null;
  const saved = loadJson(keyOf(mode === 'climb'));
  return isSavedRun(saved) && saved.run.climb === (mode === 'climb') ? saved : null;
}

export function unpackRun(saved: SavedRun) {
  Object.assign(run, saved.run, {
    rules: saved.run.climb ? climbRules(saved.run.step) : null,
    startedAt: clock.now() - saved.elapsedMs,
    checkpoint: saved.checkpoint,
  });
  Object.assign(game, saved.game);
  Object.assign(tools, saved.tools);
  Object.assign(cat, saved.cat);
  progress.count.spin = saved.spins;
}

// ---------- что не повторяется ----------

// сколько из только что заработанных осколков выдать: этаж, пройденный заново, второй раз не платит
export function unpaidShards(earned: number) {
  const { checkpoint } = run;
  if (!checkpoint) return earned;
  const fresh = Math.max(0, run.shards - checkpoint.paid);
  checkpoint.paid += fresh;
  saveCheckpoint();
  return fresh;
}

// true только в первый раз за этаж, сколько бы его ни загружали
export function claimOnce(what: string) {
  const { checkpoint } = run;
  if (!checkpoint) return true;
  if (checkpoint.claimed.includes(what)) return false;
  checkpoint.claimed.push(what);
  saveCheckpoint();
  return true;
}

// Числа, которые выпали в первый раз, после загрузки выпадут снова. Не хватило: дальше обычная случайность.
export function keepRolls<T>(name: string, act: () => T): T {
  const { checkpoint } = run;
  if (!checkpoint) return act();
  const rolls = (checkpoint.rolls[name] ??= []),
    known = rolls.length;
  let at = 0;
  const result = withRandom(
    live => () => {
      if (at === rolls.length) rolls.push(live());
      return rolls[at++];
    },
    act,
  );
  if (rolls.length > known) saveCheckpoint();
  return result;
}

// предложение наград вместе с его «Сменить»
export function keepOffer(name: string, offer: () => void) {
  keepRolls(name, offer);
  const { open } = choice;
  if (!open?.reroll) return;
  const { reroll } = open;
  let times = 0;
  open.reroll = () => keepRolls(`${name}-${++times}`, reroll);
}

// ---------- проверка сохранённого ----------

type Check = (v: unknown) => boolean;
const isTable = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber: Check = v => typeof v === 'number';
const isCount: Check = v => Number.isInteger(v) && (v as number) >= 0;
const isWithin =
  (from: number, to: number): Check =>
  v =>
    Number.isInteger(v) && (v as number) >= from && (v as number) <= to;
const isKeyOf =
  (table: object): Check =>
  v =>
    typeof v === 'string' && Object.hasOwn(table, v);
const isListOf =
  (check: Check): Check =>
  v =>
    Array.isArray(v) && v.every(check);

const isShape = isWithin(0, SHAPES.length - 1);
const isPiece: Check = v => {
  if (!isTable(v)) return false;
  const { m, t, x, y, c, tnt } = v as Partial<Piece>;
  return (
    (tnt === true || isShape(t)) &&
    isListOf(isListOf(isNumber))(m) &&
    isNumber(x) &&
    isNumber(y) &&
    typeof c === 'string'
  );
};

// те же поля того же вида, что у образца
const isLike = (v: unknown, sample: object): v is Record<string, unknown> =>
  isTable(v) && Object.entries(sample).every(([key, value]) => typeof v[key] === typeof value);

const RUN_CHECKS: Partial<Record<keyof Run, Check>> = {
  floor: isWithin(1, Infinity), // верхняя граница своя у каждого режима, см. hasRoute
  level: isKeyOf(DIFFICULTIES),
  lives: isWithin(1, Infinity),
  bosses: isListOf(isKeyOf(BOSSES)), // сколько их, проверяет hasRoute
  cards: v => isTable(v) && Object.entries(v).every(([id, level]) => isKeyOf(UPGRADES)(id) && isCount(level)),
  souvenirs: isListOf(isKeyOf(SOUVENIRS)),
  relics: isListOf(isKeyOf(RELICS)),
  // в забегах до сплавов этого поля нет, их продолжаем без сплавов
  fusions: v => v === undefined || isListOf(isKeyOf(FUSIONS))(v),
  legends: isListOf(isKeyOf(LEGEND_NAMES)),
  trophies: isListOf(isKeyOf(BOSSES)),
  curse: v => v === null || isKeyOf(FLOOR_CURSES)(v),
  step: isWithin(1, CLIMB_STEPS.length),
  shards: isCount,
  workshop: isTable,
  acornAt: v => v === undefined || isCount(v),
};
const GAME_CHECKS: Record<SavedGameKey, Check> = {
  score: isNumber,
  lines: isCount,
  pieces: isCount,
  piece: isPiece,
  queue: isListOf(isPiece),
  bag: isListOf(isShape),
  held: v => v === null || (isTable(v) && isShape(v.t)),
  rainbowDry: isNumber,
  combo: isCount,
  dryMoves: isCount,
};

// Боссов столько, сколько бывает в этом режиме, и на этаже есть кому ждать.
// Легенд выбирают при входе на первый этаж после Короля
const hasRoute = (saved: SavedRun['run']) =>
  (bossFloors(saved) === newBossFloors(saved.climb) || isShortClimb(saved)) &&
  saved.floor <= runFloors(saved) &&
  (saved.floor <= bossFloors(saved) || saved.legends.length === legendFloors(saved));

function isSavedRun(v: unknown): v is SavedRun {
  if (!isTable(v) || v.version !== SAVE_VERSION) return false;
  const { run: savedRunPart, game: savedGame, checkpoint } = v;
  return (
    isTable(savedRunPart) &&
    // поля, которых в сохранении нет, появились позже: забег из старой версии
    lastingKeys().every(key => RUN_CHECKS[key]?.(savedRunPart[key]) ?? key in savedRunPart) &&
    hasRoute(savedRunPart as unknown as SavedRun['run']) &&
    isTable(savedGame) &&
    GAME_KEYS.every(key => GAME_CHECKS[key](savedGame[key])) &&
    isLike(v.tools, { stock: {}, change: 0, bag: [] }) &&
    isLike(v.tools.stock, tools.stock) &&
    isListOf(isKeyOf(tools.stock))(v.tools.bag) &&
    isLike(v.cat, cat) &&
    isCount(v.spins) &&
    isNumber(v.elapsedMs) &&
    isTable(checkpoint) &&
    isCount(checkpoint.paid) &&
    isListOf(x => typeof x === 'string')(checkpoint.claimed) &&
    isTable(checkpoint.rolls) &&
    Object.values(checkpoint.rolls).every(isListOf(isNumber))
  );
}
