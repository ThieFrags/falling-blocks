/** всё изменяемое состояние */
// Всё изменяемое состояние. Блоки меняют поля этих объектов, а сами объекты не заменяют,
// поэтому каждый можно без правок вынести в свой модуль или стор.

// партия; state: idle | play | quiz | aim | pause | over
export const game = {
  state: 'idle',
  pack: 'nature46',
  theme: 'jungle',
  grid: [], // 20 рядов по 10 клеток: null, цвет, 'water' или 'rb' + цвет
  piece: null, // { m, t, s, c, x, y, mark, tnt }
  queue: [],
  bag: [],
  held: null,
  canHold: true,
  pieces: 0,
  rainbowDry: 0,
  fallTime: 0,
  combo: 0, // фигур подряд, которые убрали ряд или взорвали группу
  dryMoves: 0,
  cleared: 0, // сколько рядов и взрывов принесла последняя фигура
  blasted: false, // был ли цветной взрыв
  lastSpin: false, // последним был поворот, нужно для T-spin
  score: 0,
  lines: 0,
  level: 1, // уровень скорости, см. features/difficulty
  baseLevel: 1,
  levelFrom: 0,
  best: 0,
};

// фигура на опоре, см. engine/landing
export const landing = { piece: null, depth: 0, time: 0, moves: 0 };

// вопросы и серия ответов
export const quiz = {
  enabled: true,
  locked: false, // на фигуре замок
  pending: null, // действие, которое ждёт ответа
  deck: [],
  options: [],
  solution: null,
  craft: null,
  dry: 0,
  streak: 0,
  slowLeft: 0, // мс замедления за серию
};

// инвентарь крафтера
export const tools = { stock: { S: 0, I: 0, Y: 0 }, bag: [], aim: null };

// ритм-режим; все места в песне считаются в долях от её начала
export const rhythm = {
  /** @type {number | null} что сейчас слышно; null, пока песня не идёт */
  pos: null,
  bar: 0, // с какого такта продолжить
  combo: 0,
  misses: 0, // промахов подряд
  /** @type {number | null} метка, за которую комбо уже выросло */
  scored: null,
  seen: 0, // до какого места удары уже обработаны
  lastFall: 0,
  /** @type {number | null} когда закрепить лежащую фигуру */
  lockAt: null,
  mute: 0, // до какого места нажатия не считаются
  rest: 0, // сколько мс фигура лежит на вопросе
};

// битва с боссом; key: кто сейчас дерётся (null вне боя), mode: 'campaign' или ключ босса
export const boss = {
  key: null,
  mode: 'campaign',
  round: 0, // какой по счёту в БОСС РАШ
  hp: 0,
  maxHp: 0,
  timer: 0, // мс до броска
  items: [], // летящие предметы: { kind, col, wide, y, phase, t, turn }
  lastItem: null,
  lastCol: -9,
  curses: {}, // пакости на время: вид → сколько мс осталось
  slippery: 0, // сколько фигур ещё скользят
  bombLeft: 0, // сколько фигур до взрыва
  numbers: [], // всплывающие цифры урона
  x: 0, // где стоит: −1 слева, 0 по центру, 1 справа
  lane: 0, // куда идёт
  laneLeft: 0,
  shake: 0,
  springReady: false,
  dying: false,
  finished: false,
  extra: null, // чужой предмет в «Сговоре»
  thrown: 0, // сколько предметов бросил за бой
  inked: false, // попала ли клякса
};

// забег рогалика, см. features/run
export const run = {
  active: false,
  floor: 1,
  room: 0,
  level: 'normal', // сложность, ключ DIFFICULTIES
  phase: 'start', // start | room | done | trivia | boss
  type: null,
  goal: null,
  reward: null,
  lives: 0,
  bosses: [],
  cards: {}, // причмочка → уровень
  blueprints: [],
  relics: [],
  trophies: [],
  curse: null,
  trivia: null,
  lucky: false,
  crafted: 0, // сколько предметов потрачено, для кузни
  made: 0, // сколько фигур выдано, для заначки палок
  umbrellaUsed: false,
  shelf: [], // товары в открытой лавке
  shopDry: 0, // этажей подряд без лавки
  heartsBought: 0,
  climb: false, // забег в «Подъёме»
  step: 1,
  rules: null, // правила ступени вместо DIFFICULTIES
  shards: 0, // заработано за этот забег
  freeRolls: 0, // бесплатных замен на этаже
  breathUsed: false,
  siege: 0,
  risingLeft: 0,
  linesAt: 0,
  smashed: 0, // клеток разбито взрывами в этой комнате
  history: [], // снимки для часов
  fury: 0, // 0…100
  furyLeft: 0,
  startedAt: 0,
};

export const cat = { x: 4, dir: 1, mood: 'walk', moodLeft: 0, step: 0, mischief: 0, fish: 0, linesAt: 0 };

// пакости с фигурами, см. features/pranks: next и warn это предупреждение, left сколько фигур осталось
export const prank = { next: null, warn: 0, kind: null, left: 0, wait: 0, sway: 0, steps: 0 };

// достижения: done навсегда, count счётчики
export const progress = { done: {}, count: {} };

// «Подъём»: осколки, открытые ступени и покупки в мастерской
export const climb = { shards: 0, open: 1, step: 1, best: 0, levels: {} };

// эффекты
export const fx = { particles: [], shows: [], rainbowUntil: 0 };

// звук
export const audio = {
  ctx: null,
  musicBus: null,
  filter: null,
  sfxBus: null,
  noise: null,
  track: 'jungle',
  step: 0,
  nextAt: 0,
};

// удерживаемые клавиши
export const input = {
  dirs: [],
  dasTime: 0,
  shifts: 0,
  dasPause: 0,
  soft: false,
  softTime: 0,
  waitingFor: null,
};

// то, что игрок меняет в настройках; сохраняется между заходами
export const settings = {
  music: true,
  sounds: true,
  musicVolume: 0.5,
  audioShift: 0,
  rhythmMode: 'soft', // ключ RHYTHM_MODES
  das: 150,
  arr: 30,
  sdf: 20,
  dcd: 0,
  binds: {},
  bossQuiz: 'nature46', // вопросы в битве: none или ключ пака
  bossLevel: 'normal', // сложность битв, ключ DIFFICULTIES
  bossWins: {}, // побеждённые по отдельности: ключ → номер сложности
};

export const guide = { page: 0 };
