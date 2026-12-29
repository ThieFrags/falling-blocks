/** боссы, их предметы, урон, сложность */
import type { Boss, BossKey, Throwable } from '../types';

// Боссы в порядке БОСС РАШ. every: пауза между бросками в мс, items: что кидает (см. THROWABLES).
const bosses = {
  clown: {
    name: 'Гад из табакерки',
    theme: 'circus',
    track: 'circus',
    hp: 175,
    every: 9000,
    items: ['ball', 'cake', 'gift'],
    line: 'Сюрпри-и-из!',
  },
  tree: {
    name: 'Баобабыч',
    theme: 'jungle',
    track: 'tribe',
    hp: 210,
    every: 8600,
    items: ['coconut', 'banana', 'hive'],
    line: 'Кто топчет мои корни?',
  },
  monkey: {
    name: 'Бабиздюля',
    theme: 'island',
    track: 'bongos',
    hp: 230,
    every: 8400,
    items: ['slipper', 'pineapple', 'bongo'],
    line: 'У-у! А-а! Бабиздюля!',
  },
  octopus: {
    name: 'Капитан Спрут',
    theme: 'ocean',
    track: 'shanty',
    hp: 255,
    every: 8200,
    items: ['anchor', 'puffer', 'ink'],
    line: 'Свистать всех на дно!',
  },
  golem: {
    name: 'Гранит Кристаллыч',
    theme: 'cave',
    track: 'anvil',
    hp: 300,
    every: 7900,
    items: ['rock', 'crystal', 'lamp'],
    line: 'Каменный. Век. Твой.',
  },
  robot: {
    name: 'DJ Вольт',
    theme: 'club',
    track: 'drop',
    hp: 355,
    every: 7500,
    items: ['vinyl', 'disco', 'mic'],
    line: 'Сейчас будет дроп!',
  },
  king: {
    name: 'Король Черепан',
    theme: 'castle',
    track: 'throne',
    hp: 440,
    every: 7000,
    items: ['bomb', 'lock', 'fire'],
    line: 'На колени, кубик!',
  },
} satisfies Record<string, Boss>;
export const BOSSES: Record<keyof typeof bosses, Boss> = bosses;
export const BOSS_ORDER = Object.keys(BOSSES) as BossKey[];
export const isBossKey = (key: string): key is BossKey => Object.hasOwn(BOSSES, key);

// ms: сколько действует пакость, wide: сколько столбцов занимает
const throwables = {
  ball: { name: 'Мяч', text: 'Скачет по верхушкам и перекидывает блоки на соседние столбцы' },
  cake: { name: 'Торт', text: 'Залепляет кремом три столбца', wide: 3 },
  gift: { name: 'Подарок', text: 'Внутри случайная пакость любого босса' },
  coconut: { name: 'Кокос', text: 'Раскалывается на два твёрдых блока', wide: 2 },
  banana: { name: 'Банан', text: 'Две фигуры скользят до самой стены' },
  hive: { name: 'Улей', text: 'Пчёлы закрывают очередь «Дальше»', ms: 12000 },
  slipper: { name: 'Тапок', text: 'Шлепок сдвигает всё поле на клетку вбок' },
  pineapple: { name: 'Ананас', text: 'Разлетается тремя колючками по полю' },
  bongo: { name: 'Бонго', text: 'Фигура сама приплясывает влево и вправо', ms: 8000 },
  anchor: { name: 'Якорь', text: 'Пробивает столбец на пять блоков вниз' },
  puffer: { name: 'Рыба-ёж', text: 'Раздувается до мусора 2×2', wide: 2 },
  ink: { name: 'Чернила', text: 'Клякса закрывает часть поля, музыка глохнет', ms: 9000 },
  rock: { name: 'Валун', text: 'Снизу поднимается ряд с одной дыркой' },
  crystal: { name: 'Кристалл', text: 'Исчезает, только если собрать ряд с ним дважды' },
  lamp: { name: 'Фонарь', text: 'Свет гаснет, видно только вокруг фигуры', ms: 9000 },
  vinyl: {
    name: 'Пластинка',
    text: 'Влево и вправо меняются местами, музыка играет задом наперёд',
    ms: 8000,
  },
  disco: { name: 'Диско-шар', text: 'Перекрашивает все блоки' },
  mic: { name: 'Микрофон', text: 'Крик ускоряет падение и музыку', ms: 8000 },
  bomb: { name: 'Бомба', text: 'Собери ряд с ней за 6 фигур, и она рванёт в босса. Не успеешь: вылечит его' },
  lock: { name: 'Замок', text: 'Запирает Hold', ms: 14000 },
  fire: { name: 'Огненный шар', text: 'Прожигает дырки в блоках' },
} satisfies Record<string, Throwable>;
export const THROWABLES: Record<keyof typeof throwables, Throwable> = throwables;

// урон боссу и лечение
export const BOSS_DAMAGE = {
  rows: [0, 10, 24, 42, 70],
  cluster: 1.2,
  rainbow: 1.5,
  dynamite: 2.5,
  answer: 14,
  deflect: 16,
  laser: 30,
  bomb: 28,
};
export const BOSS_HEAL = { mistake: 10, bomb: 22 };
// босс, выбранный отдельно, сильнее, чем в БОСС РАШ
export const HARD_BOSS = { hp: 1.4, pace: 0.8, speed: 1.15 };
