/** боссы и их предметы */
import type { Boss, BossKey, Throwable } from '../types';
import { plural, seconds } from '../common/utils';
import { BOSS_ITEMS } from '../config/modes/boss-items';
import { PIECE_SWAP } from '../config/modes/boss-specials';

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
    special: {
      name: 'Подмена',
      icon: 'gift',
      text: `На половине здоровья метит удобную фигуру в «Дальше» и через ${seconds(PIECE_SWAP.warningMs)} меняет её на зигзаг. Успей вывести её на поле`,
    },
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
  cake: {
    name: 'Торт',
    text: 'Кладёт крем на три столбца. Крем и блоки, которые он склеил, убираются только со второго ряда',
    wide: BOSS_ITEMS.cake.columns,
  },
  gift: { name: 'Подарок', text: 'Внутри случайная пакость любого босса' },
  coconut: { name: 'Кокос', text: 'Раскалывается на два твёрдых блока', wide: BOSS_ITEMS.coconut.blocks },
  banana: { name: 'Банан', text: 'Две фигуры скользят до самой стены' },
  hive: { name: 'Улей', text: 'Пчёлы закрывают очередь «Дальше»', ms: BOSS_ITEMS.hive.durationMs },
  slipper: { name: 'Тапок', text: 'Шлепок сдвигает всё поле на клетку вбок' },
  pineapple: { name: 'Ананас', text: 'Разлетается тремя колючками по полю' },
  bongo: { name: 'Бонго', text: 'Фигура сама приплясывает влево и вправо', ms: BOSS_ITEMS.bongo.durationMs },
  anchor: { name: 'Якорь', text: 'Пробивает столбец на пять блоков вниз' },
  puffer: {
    name: 'Рыба-ёж',
    text: `Раздувается до мусора ${BOSS_ITEMS.puffer.side}×${BOSS_ITEMS.puffer.side}`,
    wide: BOSS_ITEMS.puffer.side,
  },
  ink: {
    name: 'Чернила',
    text: 'Клякса закрывает часть поля, музыка глохнет',
    ms: BOSS_ITEMS.ink.durationMs,
  },
  rock: { name: 'Валун', text: 'Снизу поднимается ряд с одной дыркой' },
  crystal: { name: 'Кристалл', text: 'Исчезает, только если собрать ряд с ним дважды' },
  lamp: { name: 'Фонарь', text: 'Свет гаснет, видно только вокруг фигуры', ms: BOSS_ITEMS.lamp.durationMs },
  vinyl: {
    name: 'Пластинка',
    text: 'Влево и вправо меняются местами, музыка играет задом наперёд',
    ms: BOSS_ITEMS.vinyl.durationMs,
  },
  disco: { name: 'Диско-шар', text: 'Перекрашивает все блоки' },
  mic: { name: 'Микрофон', text: 'Крик ускоряет падение и музыку', ms: BOSS_ITEMS.mic.durationMs },
  bomb: {
    name: 'Бомба',
    text: `Собери ряд с ней за ${plural(BOSS_ITEMS.bomb.pieces, 'фигуру', 'фигуры', 'фигур')}, и она рванёт в босса. Не успеешь: вылечит его`,
  },
  lock: { name: 'Замок', text: 'Запирает Hold', ms: BOSS_ITEMS.lock.durationMs },
  fire: { name: 'Огненный шар', text: 'Прожигает дырки в блоках' },
} satisfies Record<string, Throwable>;
export const THROWABLES: Record<keyof typeof throwables, Throwable> = throwables;
