/** типы предметной области */
// Здесь только типы: ключи таблиц выводятся из самих таблиц, поэтому новый босс или причмочка
// сразу попадают в проверку.
import type { DIFFICULTIES } from './config/difficulty';
import type { ACTIONS } from './config/keys';
import type { RHYTHM_MODES, TOOLS } from './config/rules';
import type { THEMES } from './config/themes';
import type { ACHIEVEMENTS } from './data/achievements';
import type { BOSSES, THROWABLES } from './data/bosses';
import type { BLUEPRINTS, DOOR_REWARDS, FLOOR_CURSES, RELICS, ROOMS, UPGRADES } from './data/cards';
import type { WORKSHOP } from './data/climb';
import type { ICONS } from './data/icons';
import type { PACKS } from './data/packs';
import type { PRANKS } from './data/pranks';
import type { ITEMS } from './data/recipes';
import type { SHOP_GOODS } from './data/shop';

// ---------- ключи таблиц ----------
export type Action = keyof typeof ACTIONS;
export type DifficultyKey = keyof typeof DIFFICULTIES;
export type RhythmMode = keyof typeof RHYTHM_MODES;
export type ToolKey = keyof typeof TOOLS;
export type ThemeKey = keyof typeof THEMES;
export type AchievementId = keyof typeof ACHIEVEMENTS;
export type BossKey = keyof typeof BOSSES;
export type ThrowKind = keyof typeof THROWABLES;
export type UpgradeId = keyof typeof UPGRADES;
export type RelicId = keyof typeof RELICS;
export type BlueprintId = keyof typeof BLUEPRINTS;
export type RoomType = keyof typeof ROOMS;
export type RewardKind = keyof typeof DOOR_REWARDS;
export type FloorCurse = keyof typeof FLOOR_CURSES;
export type WorkshopId = keyof typeof WORKSHOP;
export type IconKey = keyof typeof ICONS;
export type PackKey = keyof typeof PACKS;
export type PrankKind = keyof typeof PRANKS;
export type IngredientKey = keyof typeof ITEMS;
export type GoodKind = keyof typeof SHOP_GOODS;
export type TrackKey =
  | 'retro'
  | 'jungle'
  | 'sea'
  | 'mine'
  | 'boss'
  | 'rhythm'
  | 'bongos'
  | 'circus'
  | 'tribe'
  | 'shanty'
  | 'anvil'
  | 'drop'
  | 'throne';

// ---------- поле и фигуры ----------
// null, цвет, 'junk', 'water' и другие особые клетки или 'rb' + цвет у радужной
export type Cell = string | null;
export type Grid = Cell[][];
export type Point = [x: number, y: number];
export type Matrix = number[][];
export type ElementKind = 'ice' | 'sand' | 'lava';
export type Resource = 'S' | 'I' | 'Y';
export type Cost = Partial<Record<Resource, number>>;

export interface Piece {
  m: Matrix; // 0 пусто, 1 клетка, 2 радужная клетка
  t: number; // номер в SHAPES, −1 у динамита
  s: number; // поворот 0…3
  c: string; // цвет или вид клетки
  x: number;
  y: number;
  mark: number; // какая клетка радужная, −1 если никакая
  el: ElementKind | null;
  tnt?: boolean;
  prank?: PrankKind | null;
}

// ---------- таблицы ----------
export interface Rules {
  name: string;
  icon: IconKey;
  startLevel: number;
  rowsPerLevel: number;
  accel: number;
  boss: { hp: number; pace: number; speed: number; twin: number };
  run: { lives: number; garbage: number; rising: number; score: number };
  prankPace?: number;
  shop?: number;
  quizGarbage?: number;
  steal?: boolean;
  cursed?: boolean;
  rage?: boolean;
}

export interface Tool {
  name: string;
  pic: IconKey;
  color?: string;
  cost: Cost;
  blueprint?: boolean;
}

export interface Theme {
  sky: string[];
  far: string;
  near: string;
  light: string;
  bg: string;
  panel: string;
  line: string;
  well: string;
  fg: string;
  dim: string;
  accent: string;
}

export type Question = string[]; // вопрос, верный ответ, три неверных
export type Recipe = string[]; // название, ряды сетки, иконка и, если есть, цвет материала

export interface Pack {
  name: string;
  info: string;
  stars: number;
  theme: ThemeKey;
  track: TrackKey;
  music: string;
  pool?: Question[] | Recipe[];
  title?: string;
  rhythm?: boolean;
  boss?: boolean;
  rogue?: boolean;
  climb?: boolean;
}

export interface Boss {
  name: string;
  theme: ThemeKey;
  track: TrackKey;
  hp: number;
  every: number;
  items: ThrowKind[];
  line: string;
}

export interface Throwable {
  name: string;
  text: string;
  wide?: number;
  ms?: number;
}

export type AchievementScope = 'game' | 'fight' | 'shop' | 'total';
export interface Achievement {
  name: string;
  text: string;
  need: number;
  scope: AchievementScope;
  opens: UpgradeId | RelicId;
}

export interface Upgrade {
  name: string;
  build?: string;
  icon: IconKey;
  max: number;
  rare?: boolean;
  text(level: number): string;
}
export interface Relic {
  name: string;
  build?: string;
  icon: IconKey;
  text: string;
}
export interface Good {
  name: string;
  icon: IconKey;
  text: string;
}
export interface Trophy {
  name: string;
  spin: ThrowKind;
  text: string;
}
export interface Room {
  name: string;
  icon: IconKey;
  kind?: string;
  text(floor: number): string;
}
export interface Prank {
  name: string;
  text: string;
  icon: IconKey;
  pieces: number;
  reward?: number;
}
export interface ClimbStep {
  name: string;
  text: string;
  change(rules: Required<Rules>): void;
}
export interface WorkshopItem {
  name: string;
  icon: IconKey;
  cost: number[];
  text(level: number): string;
}

// ---------- выбор карточки ----------
export interface ChoiceOption {
  icon: IconKey;
  name: string;
  text: string;
  kind?: string;
  note?: string;
  rare?: boolean;
  level?: number;
  max?: number;
  price?: number;
  pick(): void;
}
export interface Choice {
  title: string;
  text: string;
  options: ChoiceOption[];
  reroll?(): ChoiceOption[];
  skip?(): void;
  skipText?: string;
}

// подсказка викторины: option это номер неверного ответа, by чья помощь
export interface Hint {
  option: number;
  by: { icon: IconKey; name: string };
}

// голос босса
export type VoiceMood = 'windup' | 'throw' | 'hurt' | 'laugh';

// ---------- состояние ----------
export type GameState = 'idle' | 'play' | 'quiz' | 'aim' | 'choice' | 'pause' | 'over';

export interface HeldPiece {
  t: number;
  mark: number;
  el: ElementKind | null;
}

export interface Game {
  state: GameState;
  pack: PackKey;
  theme: ThemeKey;
  grid: Grid; // 20 рядов по 10 клеток
  piece: Piece;
  queue: Piece[];
  bag: number[];
  held: HeldPiece | null;
  canHold: boolean;
  pieces: number;
  rainbowDry: number;
  fallTime: number;
  combo: number; // фигур подряд, которые убрали ряд или взорвали группу
  dryMoves: number;
  cleared: number; // сколько рядов и взрывов принесла последняя фигура
  blasted: boolean; // был ли цветной взрыв
  lastSpin: boolean; // последним был поворот, нужно для T-spin
  score: number;
  lines: number;
  level: number; // уровень скорости, см. rules/difficulty
  baseLevel: number;
  levelFrom: number;
  best: number;
}

export interface Landing {
  piece: Piece | null;
  depth: number;
  time: number;
  moves: number;
}

export type CraftCell = IngredientKey | null;
interface CraftBase {
  name: string;
  shape: string;
  pic: IconKey;
  color?: string;
  cells: CraftCell[];
}
// missing: угадать спрятанный ингредиент, full: собрать рецепт целиком
export type Craft =
  | (CraftBase & { mode: 'missing'; gone: IngredientKey; choices: IngredientKey[] })
  | (CraftBase & {
      mode: 'full';
      placed: CraftCell[];
      items: IngredientKey[];
      selected: IngredientKey | null;
    });

export interface Quiz {
  enabled: boolean;
  locked: boolean; // на фигуре замок
  pending: Action | null; // действие, которое ждёт ответа
  deck: (Question | Recipe)[];
  options: string[];
  solution: string | null;
  craft: Craft | null;
  dry: number;
  streak: number;
  slowLeft: number; // мс замедления за серию
}

export interface Tools {
  stock: Record<Resource, number>;
  bag: Resource[];
  aim: { x: number; y: number } | null;
}

export interface Rhythm {
  pos: number | null; // что сейчас слышно; null, пока песня не идёт
  bar: number; // с какого такта продолжить
  combo: number;
  misses: number; // промахов подряд
  scored: number | null; // метка, за которую комбо уже выросло
  seen: number; // до какого места удары уже обработаны
  lastFall: number;
  lockAt: number | null; // когда закрепить лежащую фигуру
  mute: number; // до какого места нажатия не считаются
  rest: number; // сколько мс фигура лежит на вопросе
}

export interface BossItem {
  kind: ThrowKind;
  wide: number;
  col: number;
  y: number;
  phase: 'toss' | 'fall' | 'back';
  t: number;
  turn: number;
  from: number; // где стоял босс, когда бросал
  caught: boolean; // щупальце вернёт его само
  side?: number; // куда отбит: −1, 0, 1
  hits?: boolean; // попадёт ли в босса
}
export interface BossNumber {
  text: string;
  color: string;
  t: number; // сколько мс уже видна
  dx: number;
}

export interface BossFight {
  key: BossKey | null; // кто сейчас дерётся, null вне боя
  mode: 'campaign' | 'run' | BossKey;
  round: number; // какой по счёту в БОСС РАШ
  hp: number;
  maxHp: number;
  timer: number; // мс до броска
  items: BossItem[];
  lastItem: ThrowKind | null;
  lastCol: number;
  curses: Partial<Record<ThrowKind, number>>; // пакости на время: вид → сколько мс осталось
  slippery: number; // сколько фигур ещё скользят
  bombLeft: number; // сколько фигур до взрыва
  numbers: BossNumber[]; // всплывающие цифры урона
  x: number; // где стоит: −1 слева, 0 по центру, 1 справа
  lane: number; // куда идёт
  laneLeft: number;
  shake: number;
  springReady: boolean;
  dying: boolean;
  finished: boolean;
  extra: ThrowKind | null; // чужой предмет в «Сговоре»
  thrown: number; // сколько предметов бросил за бой
  inked: boolean; // попала ли клякса
}

export interface Goal {
  label: string;
  need: number;
  left?: number; // «Осада»: сколько мс осталось
  done?: number; // «Разминка»: сколько особых ходов сделано
}
export type ShelfItem = { price: number } & (
  { kind: 'card'; id: UpgradeId } | { kind: 'relic'; id: RelicId } | { kind: GoodKind }
);
export interface Snapshot {
  grid: Grid;
  t: number;
  mark: number;
  element: ElementKind | null;
  score: number;
  lines: number;
  room: number;
}

export interface Run {
  active: boolean;
  floor: number;
  room: number;
  level: DifficultyKey;
  phase: 'start' | 'room' | 'done' | 'trivia' | 'boss';
  type: RoomType | null;
  goal: Goal | null;
  reward: RewardKind | null;
  lives: number;
  bosses: BossKey[];
  cards: Partial<Record<UpgradeId, number>>; // причмочка → уровень
  blueprints: BlueprintId[];
  relics: RelicId[];
  trophies: BossKey[];
  curse: FloorCurse | null;
  trivia: { asked: number; right: number } | null;
  lucky: boolean;
  crafted: number; // сколько предметов потрачено, для кузни
  made: number; // сколько фигур выдано, для заначки палок
  umbrellaUsed: boolean;
  shelf: ShelfItem[]; // товары в открытой лавке
  shopDry: number; // этажей подряд без лавки
  heartsBought: number;
  climb: boolean; // забег в «Подъёме»
  step: number;
  rules: Required<Rules> | null; // правила ступени вместо DIFFICULTIES
  shards: number; // заработано за этот забег
  freeRolls: number; // бесплатных замен на этаже
  breathUsed: boolean;
  siege: number;
  risingLeft: number;
  linesAt: number;
  smashed: number; // клеток разбито взрывами в этой комнате
  history: Snapshot[]; // снимки для часов
  acornAt?: number; // с какого ряда жёлудь считает следующие 8
  fury: number; // 0…100
  furyLeft: number;
  startedAt: number;
}

export interface Cat {
  x: number;
  dir: number;
  mood: 'walk' | 'sit' | 'eat';
  moodLeft: number;
  step: number;
  mischief: number;
  fish: number;
  linesAt: number;
}

export interface PrankState {
  next: PrankKind | null; // next и warn это предупреждение
  warn: number;
  kind: PrankKind | null;
  left: number; // сколько фигур осталось
  wait: number;
  sway: number;
  steps: number;
}

export interface Progress {
  done: Partial<Record<AchievementId, boolean>>;
  count: Partial<Record<AchievementId, number>>;
}

export interface Climb {
  shards: number;
  open: number;
  step: number;
  best: number;
  levels: Partial<Record<WorkshopId, number>>;
}

export interface AudioState {
  ctx: AudioContext | null;
  // остальное появляется вместе с ctx, поэтому проверять достаточно его
  musicBus: GainNode;
  filter: BiquadFilterNode;
  sfxBus: GainNode;
  noise: AudioBuffer;
  track: TrackKey;
  step: number;
  nextAt: number;
}

export interface Input {
  dirs: Action[];
  dasTime: number;
  shifts: number;
  dasPause: number;
  soft: boolean;
  softTime: number;
  waitingFor: Action | null;
}

export type Binds = Record<Action, string[]>;
export interface Settings {
  music: boolean;
  sounds: boolean;
  musicVolume: number;
  audioShift: number;
  rhythmMode: RhythmMode;
  das: number;
  arr: number;
  sdf: number;
  dcd: number;
  binds: Binds;
  bossQuiz: PackKey | 'none'; // вопросы в битве
  bossLevel: DifficultyKey; // сложность битв
  bossWins: Partial<Record<BossKey, number>>; // побеждённые по отдельности: ключ → номер сложности
}

// ---------- эффекты ----------
// искра летит, вспышка стоит на месте и расходится
export interface Spark {
  flash?: false;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  g: number;
  col?: string;
}
export interface Flash {
  flash: true;
  px: number;
  py: number;
  life: number;
  max: number;
  size?: number;
  col?: string;
}

// что каждому шоу нужно для рисования
type NoData = Record<string, never>;
export interface ShowData {
  laser: NoData;
  rainbow: NoData;
  burst: NoData;
  rewind: NoData;
  dynamite: { x: number; y: number; s: number };
  pickaxe: {
    x: number;
    y: number;
    s: number;
    cracks: number[][][];
    sprite: HTMLCanvasElement;
    struck: number;
  };
  tsunami: { end: number };
  bossIntro: { sprite: HTMLCanvasElement; b: Boss; round: string; look: BossKey; landed?: boolean };
  bossDeath: { x: number; y: number; w: number; h: number };
  banner: { title: string; text: string };
  cart: { rows: number[]; sprite: HTMLCanvasElement; tnt: HTMLCanvasElement };
}
export type ShowKind = keyof ShowData;

// осколки и кольца взрывов внутри шоу
export interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  r: number;
  color: string;
  g: number;
  grow: number;
}
export interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  size: number;
}

// рисовальщики общих частей (взрывы, осколки) берут шоу любого вида
export interface Show<K extends ShowKind = any> {
  kind: K;
  dur: number;
  hitAt: number;
  data: ShowData[K];
  blocking: boolean; // останавливает игру
  start: number;
  t: number;
  done: boolean;
  bits: Bit[];
  rings: Ring[];
  timer: number;
  onHit?(show: Show<K>): void; // в момент hitAt
  onEnd?(): void;
}
export interface Fx {
  particles: (Spark | Flash)[];
  shows: Show[];
  rainbowUntil: number;
}
