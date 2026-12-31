/** боссы и их предметы */
import type { Boss, BossKey, Throwable, ThrowKind, TrickKind } from '../types';
import { plural, seconds } from '../common/utils';
import { BOSS_ITEMS } from '../config/modes/boss-items';
import { ROOTS, SHORT_CIRCUIT, SUMMON, TENTACLE, THEFT } from '../config/modes/boss-phases';
import { PIECE_SWAP } from '../config/modes/boss-tricks';

// Боссы в порядке БОСС РАШ. tricks: приёмы на засечках здоровья, items: что изредка кидает (см. THROWABLES).
const bosses = {
  clown: {
    name: 'Гад из табакерки',
    theme: 'circus',
    track: 'circus',
    hp: 175,
    tricks: ['swap', 'ball'],
    items: ['cake', 'gift'],
    line: 'Сюрпри-и-из!',
    phase: {
      name: 'Коробка с сюрпризом',
      brief: 'Фигуры едут в закрытых коробках.',
      icon: 'gift',
      rule: 'Каждая шестая фигура едет в закрытой коробке. Она откроется, когда пролетит треть поля или встанет на блоки, а до этого не крутится.',
      help: 'Обменяй коробку через Hold: она сразу откроется.',
    },
  },
  tree: {
    name: 'Баобабыч',
    theme: 'jungle',
    track: 'tribe',
    hp: 210,
    tricks: ['hive', 'banana'],
    items: ['coconut'],
    line: 'Кто топчет мои корни?',
    phase: {
      name: 'Корни',
      brief: 'Корень поднимает столбец у стены.',
      icon: 'coconut',
      rule: `У стены лезет корень и каждые ${seconds(ROOTS.growMs)} поднимает свой столбец на клетку.`,
      help: 'Собери любой ряд, через который он прошёл: корень засохнет, и столбец опустится.',
    },
  },
  monkey: {
    name: 'Бабиздюля',
    theme: 'island',
    track: 'bongos',
    hp: 230,
    tricks: ['slipper', 'bongo'],
    items: ['pineapple'],
    line: 'У-у! А-а! Бабиздюля!',
    phase: {
      name: 'Воровка',
      brief: 'Крадёт фигуру из Hold.',
      icon: 'lock',
      rule: `Крадёт фигуру из Hold и держит его закрытым, пока не уберёшь ${plural(THEFT.rowsToReturn, 'ряд', 'ряда', 'рядов')} или не пройдёт ${seconds(THEFT.maxMs)}.`,
      help: `За ${seconds(THEFT.warningMs)} до кражи к Hold тянется рука: подсунь ненужную фигуру. Из пустого Hold красть нечего.`,
    },
  },
  octopus: {
    name: 'Капитан Спрут',
    theme: 'ocean',
    track: 'shanty',
    hp: 255,
    tricks: ['ink', 'lamp'],
    items: ['anchor', 'puffer'],
    line: 'Свистать всех на дно!',
    phase: {
      name: 'Щупальце',
      brief: 'Держит столбец у стены.',
      icon: 'ink',
      rule: `Хватает столбец у стены и держит ${seconds(TENTACLE.holdMs)}. Ставить туда нельзя, зато и мусор снизу ждёт. Какой столбец, видно заранее.`,
      help: `Нанеси ${TENTACLE.releaseDamage} урона, например убери два ряда, и щупальце отпустит раньше.`,
    },
  },
  golem: {
    name: 'Гранит Кристаллыч',
    theme: 'cave',
    track: 'anvil',
    hp: 300,
    tricks: ['rock', 'lamp'],
    items: ['crystal'],
    line: 'Каменный. Век. Твой.',
    phase: {
      name: 'Окаменение',
      brief: 'Фигуры каменеют и уходят только со второго ряда.',
      icon: 'rock',
      rule: 'Каждая пятая фигура каменеет, когда ляжет, и убирается только со второго собранного ряда.',
      help: 'Каменную видно заранее в «Дальше». Ставь её с умом или разбей киркой и динамитом.',
    },
  },
  robot: {
    name: 'DJ Вольт',
    theme: 'club',
    track: 'drop',
    hp: 355,
    tricks: ['vinyl', 'mic'],
    items: ['disco'],
    line: 'Сейчас будет дроп!',
    phase: {
      name: 'Короткое замыкание',
      brief: 'Использовал Hold или инструмент: он отключается.',
      icon: 'mic',
      rule: `Использовал Hold или инструмент, и он отключается на ${seconds(SHORT_CIRCUIT.offMs)}.`,
      help: 'Чередуй их и береги нужное на трудный момент.',
    },
  },
  king: {
    name: 'Король Черепан',
    theme: 'castle',
    track: 'throne',
    hp: 440,
    tricks: ['lock', 'fire'],
    items: ['bomb'],
    line: 'На колени, кубик!',
    phase: {
      name: 'Армия павших',
      icon: 'fire',
      rule: `На каждой засечке зовёт призрака другого босса, и ${seconds(SUMMON.durationMs)} действует его правило. В забеге приходят только те, кого ты победил.`,
      help: 'Кто пришёл и что делать, написано сбоку. Щупальце и корень можно прогнать раньше срока.',
    },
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

const SWAP = {
  name: 'Подмена',
  text: `Метит удобную фигуру в «Дальше» и через ${seconds(PIECE_SWAP.warningMs)} меняет её на зигзаг. Успей вывести её на поле`,
  icon: 'gift' as ThrowKind,
};
// имя, описание и картинка приёма или предмета
export const describeTrick = (kind: TrickKind): Throwable & { icon: ThrowKind } =>
  kind === 'swap' ? SWAP : { ...THROWABLES[kind], icon: kind };
