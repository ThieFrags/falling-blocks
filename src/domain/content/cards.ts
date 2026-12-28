/** карточки, реликвии, трофеи и комнаты рогалика */
import type {
  BossKey,
  Good,
  PackKey,
  Relic,
  RelicId,
  Room,
  ThemeKey,
  TrackKey,
  Trophy,
  Upgrade,
  UpgradeId,
} from '../types';
import { plural, resources, seconds } from '../common/utils';
import { FURY } from '../config/rules';

// Карточки рогалика. icon: картинка из content/icons, spin: вращающийся предмет из canvas/models.
// text получает уровень, который карточка даст после выбора.

// причмочки (в коде upgrades): копятся до max уровней
const upgrades = {
  powder: {
    name: 'Дешёвый порох',
    build: 'Взрывник',
    icon: 'gunpowder',
    max: 2,
    text: n => `Динамит дешевле: порох −${n}`,
  },
  fuse: {
    name: 'Трофеи взрыва',
    build: 'Взрывник',
    icon: 'dynamite',
    max: 3,
    text: n => `Динамит и цветной взрыв дают ещё ${resources(n * 2)}`,
  },
  temper: {
    name: 'Вспыльчивость',
    build: 'Взрывник',
    icon: 'flame',
    max: 3,
    text: n => `Ярость копится быстрее на ${n * 35}%`,
  },
  prism: {
    name: 'Призма',
    build: 'Цветной',
    icon: 'prism',
    max: 3,
    text: n => `Для цветного взрыва хватает ${plural(12 - n, 'клетки', 'клеток', 'клеток')}`,
  },
  paint: {
    name: 'Едкая краска',
    build: 'Цветной',
    icon: 'paint',
    max: 3,
    text: n => `Цветной взрыв: очки и урон боссу +${n * 40}%`,
  },
  pockets: {
    name: 'Глубокие карманы',
    build: 'Крафтер',
    icon: 'chest',
    max: 3,
    text: n => `Каждый ряд даёт ещё ${resources(n)}`,
  },
  toolbox: {
    name: 'Ящик с припасами',
    build: 'Крафтер',
    icon: 'table',
    max: 3,
    text: n => `В начале комнаты: ${resources(n * 3)}`,
  },
  hint: {
    name: 'Подсказка',
    build: 'Умник',
    icon: 'book',
    max: 2,
    text: n => `В викторине подсвечивает неверные ответы: ${n}`,
  },
  heavy: {
    name: 'Тяжёлые ряды',
    build: 'Мастер рядов',
    icon: 'ironblock',
    max: 3,
    text: n => `От 2 рядов сразу: очки и урон боссу +${n * 30}%`,
  },
  rhythm: {
    name: 'Разогрев',
    build: 'Мастер рядов',
    icon: 'bolt',
    max: 2,
    text: n => `Комбо не сбивается после ${plural(n, 'пустой фигуры', 'пустых фигур', 'пустых фигур')}`,
  },
  star: {
    name: 'Звездочёт',
    build: 'Радужный',
    icon: 'star',
    max: 3,
    text: n => `Радужная клетка выпадает чаще: ×${1 + n}`,
  },
  fishing: {
    name: 'Рыбалка',
    build: 'Кошатник',
    icon: 'fish',
    max: 3,
    text: n => `Рыба за каждые ${5 - n} ряда`,
  },
  feather: {
    name: 'Лёгкое перо',
    build: 'Защита',
    icon: 'feather',
    max: 3,
    text: n => `Фигуры падают медленнее на ${n * 12}%`,
  },
  broom: {
    name: 'Метла',
    build: 'Защита',
    icon: 'broom',
    max: 2,
    text: n => `В начале комнаты сгорают нижние ряды: ${n}`,
  },
  // открываются за достижения, см. content/achievements
  patience: {
    name: 'Крепкие нервы',
    build: 'Защита',
    icon: 'hourglass',
    max: 3,
    text: n => `На дне у фигуры на 0,${n * 2} с больше`,
  },
  discount: {
    name: 'Скидочная карта',
    build: 'Крафтер',
    icon: 'coin',
    max: 2,
    text: n => `В лавке всё дешевле на ${n * 20}%`,
  },
  holey: {
    name: 'Моль',
    build: 'Защита',
    icon: 'moth',
    max: 2,
    text: n => `В мусорных рядах дырок больше на ${n}`,
  },
  echo: {
    name: 'Тяжёлая рука',
    build: 'Защита',
    icon: 'glove',
    max: 3,
    text: n => `Отбитый предмет бьёт босса сильнее на ${n * 50}%`,
  },
  heart: {
    name: 'Запасное сердце',
    build: 'Защита',
    icon: 'heart',
    max: 2,
    rare: true,
    text: () => 'Плюс одна жизнь прямо сейчас',
  },
} satisfies Record<string, Upgrade>;
export const UPGRADES: Record<keyof typeof upgrades, Upgrade> = upgrades;

// чертежи: открывают новые предметы в панели крафта
const blueprints = {
  cart: { name: 'Чертёж: вагонетка', icon: 'cart', text: 'ТНТ-вагонетка сносит два нижних ряда' },
  magnet: {
    name: 'Чертёж: магнит',
    icon: 'magnet',
    text: 'Стягивает блоки самого частого цвета в одну кучу',
  },
  rewind: { name: 'Чертёж: часы', icon: 'clock', text: 'Отматывают последний ход' },
} satisfies Record<string, Good>;
export const BLUEPRINTS: Record<keyof typeof blueprints, Good> = blueprints;

// редкие причмочки (в коде relics): меняют правила, с собой не больше RELIC_LIMIT
export const RELIC_LIMIT = 5;
const relics = {
  shrapnel: { name: 'Мегазаряд', build: 'Взрывник', icon: 'dynamite', text: 'Динамит взрывает 5×5' },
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
  genius: {
    name: 'Диплом гения',
    build: 'Умник',
    icon: 'diploma',
    text: 'В викторине подсвечивает неверный ответ, а верный сжигает нижний ряд',
  },
  stick: {
    name: 'Заначка палок',
    build: 'Мастер рядов',
    icon: 'longpiece',
    text: 'Каждая пятая фигура: палка',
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
    text: 'Кот не скидывает блоки, а за рыбу съедает сразу три',
  },
  umbrella: {
    name: 'Крепкий зонт',
    build: 'Защита',
    icon: 'shield',
    text: 'Первая пакость или мусорный ряд в комнате отскакивает',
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
    text: 'Каждый третий предмет босса отлетает в него сам',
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
    text: 'Каждая седьмая фигура: желе',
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
    text: 'Комбо от ×4 каждый раз сжигает нижний ряд',
  },
  berserk: {
    name: 'Кровь кипит',
    build: 'Взрывник',
    icon: 'flame',
    get text() {
      return `Ярость длится ${seconds(FURY.relicMs)}, а не ${seconds(FURY.ms)}`;
    },
  },
} satisfies Record<string, Relic>;
export const RELICS: Record<keyof typeof relics, Relic> = relics;

// карточка по названию: обычная причмочка или реликвия
export const cardOf = (id: UpgradeId | RelicId): Upgrade | Relic =>
  id in UPGRADES ? UPGRADES[id as UpgradeId] : RELICS[id as RelicId];

// трофеи боссов: действуют до конца забега
export const TROPHIES: Record<BossKey, Trophy> = {
  clown: { name: 'Пружина Гада', spin: 'gift', text: 'Первый предмет каждого босса отскакивает сам' },
  tree: { name: 'Вечный жёлудь', spin: 'coconut', text: 'Каждые 8 рядов вырастают 4 ресурса' },
  monkey: { name: 'Барабан Бабиздюли', spin: 'bongo', text: 'Комбо копит ярость втрое быстрее' },
  octopus: { name: 'Повязка Спрута', spin: 'ink', text: 'Чернила и темнота не действуют' },
  golem: {
    name: 'Каменный кулак',
    spin: 'rock',
    text: 'Сброс с высоты от 8 клеток ломает мусор под фигурой',
  },
  robot: { name: 'Вечный дроп', spin: 'vinyl', text: 'Каждые 12 фигур одна падает динамитом' },
  king: { name: 'Корона Черепана', spin: 'lock', text: 'Забег пройден' },
};

// комнаты: goal ставит цель, text её описывает
const rooms = {
  rows: {
    name: 'Чистка',
    icon: 'broom',
    text: f => `Собери ${plural(5 + f, 'ряд', 'ряда', 'рядов')}. 10 взорванных клеток тоже идут за ряд`,
  },
  dig: { name: 'Раскопки', icon: 'pickaxe', text: () => 'Снизу поднимется мусор. Убери его весь' },
  survive: {
    name: 'Осада',
    icon: 'shield',
    text: () => 'Продержись 50 секунд, пока снизу лезут мусорные ряды',
  },
  living: {
    name: 'Живые блоки',
    icon: 'lava',
    text: f => `Собери ${plural(3 + f, 'ряд', 'ряда', 'рядов')}. Фигуры изо льда, песка и лавы`,
  },
  combo: {
    name: 'Разминка',
    icon: 'bolt',
    text: f =>
      `Сделай ${plural(3 + (f >> 2), 'особый ход', 'особых хода', 'особых ходов')}: 2 ряда сразу, комбо, T-spin или взрыв`,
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
} satisfies Record<string, Room>;
export const ROOMS: Record<keyof typeof rooms, Room> = rooms;

// награды за дверью
export const DOOR_REWARDS = {
  card: { name: 'причмочка', text: 'Причмочка на выбор' },
  relic: { name: 'редкая причмочка', text: 'Редкая причмочка на выбор' },
  heal: { name: 'передышка', text: 'Сгорят 4 нижних ряда, и ещё причмочка' },
};

export const FLOOR_CURSES = {
  hold: 'Hold закрыт',
  blind: '«Дальше» показывает одну фигуру',
  haste: 'Фигуры падают на 25% быстрее',
};

export const RUN_FLOORS = 6,
  RUN_BOSS_HP = [150, 190, 235, 285, 340, 420],
  RUN_SPEED = [1, 2, 4, 5, 7, 8], // уровень скорости на этаже, к нему прибавляется startLevel сложности
  // вопросы викторины сложнее с каждым этажом
  RUN_QUIZ: PackKey[] = ['nature46', 'nature46', 'nature7', 'nature7', 'craft', 'hard'],
  RUN_TRACKS: Partial<Record<ThemeKey, TrackKey>> = {
    circus: 'retro',
    jungle: 'jungle',
    island: 'jungle',
    ocean: 'sea',
    cave: 'mine',
    club: 'retro',
    castle: 'boss',
  };
