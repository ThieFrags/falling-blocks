/** карточки, реликвии, трофеи и комнаты рогалика */
import type {
  BossKey,
  FloorSet,
  Good,
  Relic,
  RelicId,
  Room,
  SouvenirId,
  ThemeKey,
  TrackKey,
  Trophy,
  Upgrade,
  UpgradeId,
} from '../types';
import {
  areaText,
  bottomRows,
  decimal,
  percent,
  plural,
  resources,
  seconds,
  secondsShort,
  speedChange,
  squareText,
} from '../common/utils';
import { COLOR_BLAST } from '../config/shared/color-blasts';
import {
  BUCKET_HOLES,
  CART_ROWS,
  DYNAMITE_REACH_CELLS,
  PICKAXE_REACH_CELLS,
} from '../config/shared/tool-effects';
import { CAT_FISH } from '../config/modes/rogue-cat';
import { FURY } from '../config/modes/rogue-fury';
import { HEAL_ROWS, SUPPLIES } from '../config/modes/rogue-rewards';
import {
  HASTE_CURSE_SHARE,
  LIVING_ROOM,
  ROOM_GOALS,
  SMASHED_CELLS_PER_ROW,
} from '../config/modes/rogue-rooms';
import { BLAST_REWARD_CELLS, RUN_INCOME_SHARE } from '../config/modes/rogue-resource-income';
import { RELICS_POWER, TROPHIES_POWER, UPGRADES_POWER } from '../config/modes/rogue-upgrades';

// Карточки рогалика. icon: картинка из content/icons, spin: вращающийся предмет из canvas/items/models.
// text получает уровень, который карточка даст после выбора.

// сколько ресурсов на самом деле даст забег, для описаний: с точностью до сотой
export const runIncome = (n: number) => Math.round(n * RUN_INCOME_SHARE * 100) / 100;

// рыба для кота: раз в столько рядов
export const fishEvery = (level: number) => CAT_FISH.everyRows - level * UPGRADES_POWER.fishing.fewerRows;

// цели комнат на этаже f; набор floors берётся из сложности
export const rowsRoomRows = (f: number, floors: FloorSet = 'steep') => {
  const { first, perFloor } = ROOM_GOALS[floors].rows;
  return first + f * perFloor;
};
export const digRoomRows = (f: number, floors: FloorSet = 'steep') => {
  const { first, perFloor } = ROOM_GOALS[floors].digRows;
  return first + Math.round(f * perFloor);
};
export const comboRoomMoves = (f: number, floors: FloorSet = 'steep') => {
  const { first, floorsPerExtra } = ROOM_GOALS[floors].moves;
  return first + Math.floor(f / floorsPerExtra);
};
export const surviveRoomMs = (f: number, floors: FloorSet = 'steep') => {
  const { first, perFloor } = ROOM_GOALS[floors].siegeMs;
  return first + f * perFloor;
};
export const livingRoomRows = (f: number) => LIVING_ROOM.first + f;

// Легендам нечего на это ответить: мусора, пакостей и предметов у них нет, а поле каждый раз чистое
const NOT_ON_LEGENDS = '. На легендах не действует';

// причмочки (в коде upgrades): копятся до max уровней
const upgrades = {
  fuse: {
    name: 'Трофеи взрыва',
    build: 'Взрывник',
    icon: 'dynamite',
    max: 3,
    text: n =>
      `Динамит и цветной взрыв от ${BLAST_REWARD_CELLS} блоков: ещё ${resources(UPGRADES_POWER.fuse.resources[n - 1])}`,
  },
  temper: {
    name: 'Вспыльчивость',
    build: 'Взрывник',
    icon: 'flame',
    max: 3,
    text: n => `Ярость копится быстрее на ${percent(UPGRADES_POWER.temper.furyShare[n - 1])}%`,
  },
  prism: {
    name: 'Призма',
    build: 'Цветной',
    icon: 'prism',
    max: 3,
    text: n =>
      `Для цветного взрыва хватает ${plural(COLOR_BLAST.minCells - n * UPGRADES_POWER.prism.fewerCells, 'клетки', 'клеток', 'клеток')}`,
  },
  paint: {
    name: 'Едкая краска',
    build: 'Цветной',
    icon: 'paint',
    max: 3,
    text: n => `Цветной взрыв: очки и урон боссу +${percent(UPGRADES_POWER.paint.powerShare[n - 1])}%`,
  },
  pockets: {
    name: 'Глубокие карманы',
    build: 'Крафтер',
    icon: 'chest',
    max: 3,
    text: n => `Каждый ряд даёт ещё ${resources(UPGRADES_POWER.pockets.resourcesPerRow[n - 1])}`,
  },
  toolbox: {
    name: 'Ящик с припасами',
    build: 'Крафтер',
    icon: 'table',
    max: 3,
    text: n =>
      `В начале комнаты и боя с легендой: ${resources(runIncome(n * UPGRADES_POWER.toolbox.resources))}`,
  },
  heavy: {
    name: 'Тяжёлые ряды',
    build: 'Мастер рядов',
    icon: 'ironblock',
    max: 3,
    text: n => `От 2 рядов сразу: очки и урон боссу +${percent(UPGRADES_POWER.heavy.powerShare[n - 1])}%`,
  },
  rhythm: {
    name: 'Разогрев',
    build: 'Мастер рядов',
    icon: 'bolt',
    max: 2,
    text: n =>
      `Комбо не сбивается после ${plural(n * UPGRADES_POWER.rhythm.emptyPieces, 'пустой фигуры', 'пустых фигур', 'пустых фигур')}`,
  },
  star: {
    name: 'Звездочёт',
    build: 'Радужный',
    icon: 'star',
    max: 3,
    text: n => `Радужная клетка выпадает чаще на ${percent(UPGRADES_POWER.star.chanceShare[n - 1])}%`,
  },
  feather: {
    name: 'Лёгкое перо',
    build: 'Защита',
    icon: 'feather',
    max: 3,
    text: n =>
      `Фигуры падают медленнее на ${percent(speedChange(1 + n * UPGRADES_POWER.feather.fallPauseShare))}%`,
  },
  broom: {
    name: 'Метла',
    build: 'Защита',
    icon: 'broom',
    max: 2,
    text: n => `В начале комнаты сгорают нижние ряды: ${n * UPGRADES_POWER.broom.rows}${NOT_ON_LEGENDS}`,
  },
  // открываются за достижения, см. content/achievements
  patience: {
    name: 'Крепкие нервы',
    build: 'Защита',
    icon: 'hourglass',
    max: 3,
    text: n => `На дне у фигуры на ${secondsShort(n * UPGRADES_POWER.patience.landingMs)} с больше`,
  },
  discount: {
    name: 'Скидочная карта',
    build: 'Крафтер',
    icon: 'coin',
    max: 2,
    text: n => `В лавке всё дешевле на ${percent(n * UPGRADES_POWER.discount.priceShare)}%`,
  },
  holey: {
    name: 'Моль',
    build: 'Защита',
    icon: 'moth',
    max: 2,
    text: n =>
      (n < UPGRADES_POWER.holey.eatFromLevel
        ? 'Дырки в мусорных рядах всегда друг под другом'
        : 'Дырки в мусоре друг под другом, а каждый третий ряд моль съедает') + NOT_ON_LEGENDS,
  },
  echo: {
    name: 'Тяжёлая рука',
    build: 'Защита',
    icon: 'glove',
    max: 3,
    text: n =>
      `Отбитый предмет бьёт босса сильнее на ${percent(n * UPGRADES_POWER.echo.damageShare)}%${NOT_ON_LEGENDS}`,
  },
  heart: {
    name: 'Запасное сердце',
    build: 'Защита',
    icon: 'heart',
    max: 2,
    rare: true,
    text: () => 'Плюс одна жизнь прямо сейчас',
  },
  kick: {
    name: 'С ноги',
    build: 'Боец',
    icon: 'boots',
    max: 2,
    text: n => `Первый удар в бою с боссом: урон ×${1 + UPGRADES_POWER.kick.damageShare[n - 1]}`,
  },
  finish: {
    name: 'Добивание',
    build: 'Боец',
    icon: 'sword',
    max: 2,
    text: n =>
      `Урон +${percent(UPGRADES_POWER.finish.damageShare[n - 1])}%, когда у босса меньше ${percent(UPGRADES_POWER.finish.healthShare)}% здоровья`,
  },
  grudge: {
    name: 'Злопамятность',
    build: 'Боец',
    icon: 'book',
    max: 2,
    text: n =>
      `Каждая фигура без урона усиливает следующий удар на ${percent(UPGRADES_POWER.grudge.sharePerPiece[n - 1])}%, не больше ${percent(UPGRADES_POWER.grudge.maxShare)}%`,
  },
  snack: {
    name: 'Перекус',
    build: 'Крафтер',
    icon: 'bread',
    max: 2,
    text: n => `Босс сменил фазу: ${resources(UPGRADES_POWER.snack.resources[n - 1])}`,
  },
  breather: {
    name: 'Отдышаться',
    build: 'Защита',
    icon: 'bed',
    max: 1,
    text: () => `Потерял сердце: ${seconds(UPGRADES_POWER.breather.ms)} фигуры падают вдвое медленнее`,
  },
  // Про сувениры: попадают в колоду вместе со своим сувениром, у каждого дешевле, сильнее и больше.
  // Чего здесь не хватает, то среди редких
  powder: {
    name: 'Дешёвый порох',
    build: 'Взрывник',
    icon: 'gunpowder',
    max: 2,
    souvenir: 'tnt',
    text: n => `Динамит дешевле: порох −${n * UPGRADES_POWER.powder.cheaperBy}`,
  },
  wick: {
    name: 'Злой фитиль',
    build: 'Взрывник',
    icon: 'torch',
    max: 2,
    souvenir: 'tnt',
    text: n => `Динамит бьёт босса сильнее на ${percent(UPGRADES_POWER.wick.damageShare[n - 1])}%`,
  },
  handle: {
    name: 'Лёгкая ручка',
    build: 'Шахтёр',
    icon: 'stick',
    max: 2,
    souvenir: 'pick',
    text: n => `Кирка дешевле: железо −${n * UPGRADES_POWER.handle.cheaperBy}`,
  },
  sharp: {
    name: 'Заточка',
    build: 'Шахтёр',
    icon: 'flint',
    max: 2,
    souvenir: 'pick',
    text: n =>
      `Кирка бьёт и босса: ${decimal(UPGRADES_POWER.sharp.damagePerCell[n - 1])} урона за сломанный блок`,
  },
  tap: {
    name: 'Ржавый кран',
    build: 'Крафтер',
    icon: 'tap',
    max: 2,
    souvenir: 'bucket',
    text: n => `Ведро дешевле: железо −${n * UPGRADES_POWER.tap.cheaperBy}`,
  },
  boil: {
    name: 'Кипяток',
    build: 'Крафтер',
    icon: 'campfire',
    max: 2,
    souvenir: 'bucket',
    text: n => `Ведро бьёт и босса: ${UPGRADES_POWER.boil.damagePerHole[n - 1]} урона за залитую пустоту`,
  },
  bottom: {
    name: 'Второе дно',
    build: 'Крафтер',
    icon: 'waterbucket',
    max: 2,
    souvenir: 'bucket',
    text: n =>
      `Ведро заливает до ${plural(BUCKET_HOLES + n * UPGRADES_POWER.bottom.moreHoles, 'пустоты', 'пустот', 'пустот')}`,
  },
  fishing: {
    name: 'Рыбалка',
    build: 'Кошатник',
    icon: 'fish',
    max: 3,
    souvenir: 'cat',
    text: n => `Рыба за каждые ${fishEvery(n)} ряда`,
  },
  claws: {
    name: 'Когти',
    build: 'Кошатник',
    icon: 'claws',
    max: 2,
    souvenir: 'cat',
    text: n => `Кот бьёт и босса: ${UPGRADES_POWER.claws.damagePerBlock[n - 1]} урона за съеденный блок`,
  },
  grease: {
    name: 'Смазка',
    build: 'Шахтёр',
    icon: 'oil',
    max: 2,
    souvenir: 'cart',
    text: n => `Вагонетка дешевле: железо −${n * UPGRADES_POWER.grease.cheaperBy}`,
  },
  cargo: {
    name: 'Полный вагон',
    build: 'Шахтёр',
    icon: 'coal',
    max: 2,
    souvenir: 'cart',
    text: n => `Вагонетка бьёт босса сильнее на ${percent(UPGRADES_POWER.cargo.damageShare[n - 1])}%`,
  },
  fridge: {
    name: 'Старый холодильник',
    build: 'Крафтер',
    icon: 'fridge',
    max: 2,
    souvenir: 'magnet',
    text: n => `Магнит дешевле: железо −${n * UPGRADES_POWER.fridge.cheaperBy}`,
  },
  spark: {
    name: 'Статика',
    build: 'Крафтер',
    icon: 'redstone',
    max: 2,
    souvenir: 'magnet',
    text: n => `Магнит бьёт и босса: ${UPGRADES_POWER.spark.damagePerBlock[n - 1]} урона за притянутый блок`,
  },
  spring: {
    name: 'Запасная пружина',
    build: 'Крафтер',
    icon: 'spring',
    max: 2,
    souvenir: 'rewind',
    text: n => `Часы дешевле: палки −${n * UPGRADES_POWER.spring.cheaperBy}`,
  },
  dejavu: {
    name: 'Дежавю',
    build: 'Крафтер',
    icon: 'repeater',
    max: 2,
    souvenir: 'rewind',
    text: n =>
      `Фигура после отмотки бьёт босса сильнее на ${percent(UPGRADES_POWER.dejavu.damageShare[n - 1])}%`,
  },
} satisfies Record<string, Upgrade>;
export const UPGRADES: Record<keyof typeof upgrades, Upgrade> = upgrades;

// сувениры: предметы крафта и кот; в забеге есть только те, что собрал
export const SOUVENIRS: Record<SouvenirId, Good> = {
  tnt: {
    name: 'Динамит',
    icon: 'dynamite',
    text: `Взрывает ${squareText(DYNAMITE_REACH_CELLS)} там, где упал`,
  },
  pick: {
    name: 'Кирка',
    icon: 'pickaxe',
    text: `Ломает блоки в квадрате ${squareText(PICKAXE_REACH_CELLS)} на выбор`,
  },
  bucket: { name: 'Ведро', icon: 'waterbucket', text: `Волна заливает пустоты, до ${BUCKET_HOLES} сразу` },
  cat: { name: 'Кот', icon: 'cat', text: 'Гуляет по блокам, а за рыбу съедает самый мешающий' },
  cart: { name: 'Вагонетка', icon: 'cart', text: `Сносит ${bottomRows(CART_ROWS)}` },
  magnet: { name: 'Магнит', icon: 'magnet', text: 'Стягивает блоки самого частого цвета в одну кучу' },
  rewind: { name: 'Часы', icon: 'clock', text: 'Отматывают последний ход' },
};

// редкие причмочки (в коде relics): меняют правила, с собой не больше RELIC_LIMIT.
// legendary: самые сильные. Место занимают как все, но выпадают реже и стоят дороже
const relics = {
  shrapnel: {
    name: 'Мегазаряд',
    build: 'Взрывник',
    icon: 'dynamite',
    souvenir: 'tnt',
    text: `Динамит взрывает ${squareText(RELICS_POWER.shrapnel.reachCells)}`,
  },
  palette: {
    name: 'Бедная палитра',
    build: 'Цветной',
    icon: 'palette',
    text: 'Цветов на один меньше: J и L красятся одинаково',
  },
  forge: {
    name: 'Золотая кузня',
    build: 'Крафтер',
    icon: 'anvil',
    text: 'Каждый третий предмет крафта бесплатный',
  },
  stick: {
    name: 'Заначка палок',
    build: 'Мастер рядов',
    icon: 'longpiece',
    text: 'Каждая восьмая фигура: палка',
    legendary: true,
  },
  spinner: {
    name: 'Бешеная юла',
    build: 'Мастер рядов',
    icon: 'tpiece',
    text: 'T-spin сжигает ещё и нижний ряд',
  },
  twins: {
    name: 'Двойная радуга',
    build: 'Радужный',
    icon: 'rainbow',
    text: 'Радужная клетка уносит ещё и самый частый цвет',
  },
  gourmet: {
    name: 'Кошачья мята',
    build: 'Кошатник',
    icon: 'cat',
    souvenir: 'cat',
    text: 'Кот не скидывает блоки, а за рыбу съедает сразу три',
  },
  umbrella: {
    name: 'Крепкий зонт',
    build: 'Защита',
    icon: 'shield',
    text: 'Первая пакость или мусорный ряд в комнате отскакивает' + NOT_ON_LEGENDS,
  },
  // открываются за достижения
  breath: {
    name: 'Второе дыхание',
    build: 'Защита',
    icon: 'lungs',
    text: 'Один раз за забег вместо конца игры остаётся одно сердце',
  },
  tentacle: {
    name: 'Щупальце',
    build: 'Защита',
    icon: 'tentacle',
    text: 'Каждый второй предмет босса отлетает в него сам' + NOT_ON_LEGENDS,
  },
  spread: {
    name: 'Цепная реакция',
    build: 'Цветной',
    icon: 'links',
    text: 'Цветной взрыв сносит и соседние клетки',
  },
  friend: {
    name: 'Желейный друг',
    build: 'Мастер рядов',
    icon: 'jelly',
    text: 'Каждая четырнадцатая фигура: желе',
    legendary: true,
  },
  sack: {
    name: 'Бездонный мешок',
    build: 'Крафтер',
    icon: 'sack',
    text: 'Редких причмочек можно носить на две больше',
  },
  runup: {
    name: 'Разгон',
    build: 'Мастер рядов',
    icon: 'boot',
    text: `Комбо от ×${RELICS_POWER.runup.fromCombo} каждый раз сжигает нижний ряд`,
  },
  berserk: {
    name: 'Кровь кипит',
    build: 'Взрывник',
    icon: 'flame',
    get text() {
      return `В ярости ${plural(FURY.relicBlasts, 'взрыв', 'взрыва', 'взрывов')} за ${seconds(FURY.relicDurationMs)}, а не ${FURY.blasts} за ${seconds(FURY.durationMs)}`;
    },
  },
  secondHand: {
    name: 'Вторая рука',
    build: 'Боец',
    icon: 'hand',
    text: 'Hold можно нажать дважды за фигуру',
  },
  // про сувениры
  drill: {
    name: 'Отбойник',
    build: 'Шахтёр',
    icon: 'pickaxe',
    souvenir: 'pick',
    text: `Кирка ломает ${areaText(RELICS_POWER.drill.reachCells)}: выше и глубже`,
  },
  train: {
    name: 'Длинный состав',
    build: 'Шахтёр',
    icon: 'rail',
    souvenir: 'cart',
    text: `Вагонетка сносит ${bottomRows(CART_ROWS + RELICS_POWER.train.moreRows)}`,
  },
  poles: {
    name: 'Два полюса',
    build: 'Крафтер',
    icon: 'magnet',
    souvenir: 'magnet',
    text: 'Магнит стягивает сразу два самых частых цвета',
  },
  loop: {
    name: 'Петля',
    build: 'Крафтер',
    icon: 'clock',
    souvenir: 'rewind',
    text: 'Первая отмотка в каждой комнате и у босса бесплатная',
  },
} satisfies Record<string, Relic>;
export const RELICS: Record<keyof typeof relics, Relic> = relics;

export const isLegendary = (id: UpgradeId | RelicId) => id in RELICS && !!RELICS[id as RelicId].legendary;

// карточка по названию: обычная причмочка или реликвия
export const cardOf = (id: UpgradeId | RelicId): Upgrade | Relic =>
  id in UPGRADES ? UPGRADES[id as UpgradeId] : RELICS[id as RelicId];

// что написать на карточке мелко: про какой она сувенир, а если общая, то из какой сборки
export const kindOf = (card: Upgrade | Relic) => (card.souvenir ? SOUVENIRS[card.souvenir].name : card.build);

// трофеи боссов: действуют до конца забега
export const TROPHIES: Record<BossKey, Trophy> = {
  clown: { name: 'Пружина Гада', spin: 'gift', text: 'Первый предмет каждого босса отскакивает сам' },
  tree: {
    name: 'Вечный жёлудь',
    spin: 'coconut',
    text: `Каждые ${plural(TROPHIES_POWER.tree.everyRows, 'ряд', 'ряда', 'рядов')} вырастает ${resources(runIncome(TROPHIES_POWER.tree.resources))}`,
  },
  monkey: { name: 'Барабан Бабиздюли', spin: 'bongo', text: 'Комбо копит ярость втрое быстрее' },
  octopus: { name: 'Повязка Спрута', spin: 'ink', text: 'Чернила и темнота не действуют' },
  golem: {
    name: 'Каменный кулак',
    spin: 'rock',
    text: `Сброс с высоты от ${plural(TROPHIES_POWER.golem.fallCells, 'клетки', 'клеток', 'клеток')} ломает мусор под фигурой`,
  },
  robot: {
    name: 'Вечный дроп',
    spin: 'vinyl',
    text: `Каждые ${plural(TROPHIES_POWER.robot.every, 'фигуру', 'фигуры', 'фигур')} одна падает динамитом`,
  },
  king: { name: 'Корона Черепана', spin: 'lock', text: 'Король повержен' },
};

// комнаты: goal ставит цель, text её описывает
const rooms = {
  rows: {
    name: 'Чистка',
    icon: 'broom',
    text: (f, floors) =>
      `Собери ${plural(rowsRoomRows(f, floors), 'ряд', 'ряда', 'рядов')}. ${plural(SMASHED_CELLS_PER_ROW, 'взорванная клетка', 'взорванные клетки', 'взорванных клеток')} тоже идут за ряд`,
  },
  dig: { name: 'Раскопки', icon: 'pickaxe', text: () => 'Снизу поднимется мусор. Убери его весь' },
  survive: {
    name: 'Осада',
    icon: 'shield',
    text: (f, floors) => `Продержись ${seconds(surviveRoomMs(f, floors))}, пока снизу лезут мусорные ряды`,
  },
  living: {
    name: 'Живые блоки',
    icon: 'lava',
    text: f => `Собери ${plural(livingRoomRows(f), 'ряд', 'ряда', 'рядов')}. Фигуры изо льда, песка и лавы`,
  },
  combo: {
    name: 'Разминка',
    icon: 'bolt',
    text: (f, floors) =>
      `Сделай ${plural(comboRoomMoves(f, floors), 'особый ход', 'особых хода', 'особых ходов')}: 2 ряда сразу, комбо, T-spin или взрыв`,
  },
  shop: {
    name: 'Лавка',
    icon: 'coin',
    kind: 'торговля',
    text: () => 'Без боя: ресурсы меняются на причмочки и сердце',
  },
  chest: {
    name: 'Сундук',
    icon: 'chest',
    kind: 'редкость и проклятие',
    text: () => 'Без боя: редкая причмочка вместе с проклятием на весь этаж',
  },
  upgrader: {
    name: 'UPGRADER',
    icon: 'upgrader',
    kind: 'риск',
    text: () => 'Без боя: поставь свои вещи на лучшую. Не повезёт, и они сгорят',
  },
} satisfies Record<string, Room>;
export const ROOMS: Record<keyof typeof rooms, Room> = rooms;

// награды за дверью: за бой в комнате перед боссом
export const DOOR_REWARDS = {
  supplies: { name: 'припасы', text: resources(SUPPLIES) },
  heal: { name: 'передышка', text: `Сгорят ${bottomRows(HEAL_ROWS)}` },
};

export const FLOOR_CURSES = {
  hold: 'Hold закрыт',
  blind: '«Дальше» показывает одну фигуру',
  haste: `Фигуры падают на ${percent(speedChange(1 - HASTE_CURSE_SHARE))}% быстрее`,
};

// музыка этажа по виду босса
export const RUN_TRACKS: Partial<Record<ThemeKey, TrackKey>> = {
  circus: 'retro',
  jungle: 'jungle',
  island: 'jungle',
  ocean: 'sea',
  cave: 'mine',
  club: 'retro',
  castle: 'boss',
};
