/** «Подъём»: ступени, осколки, мастерская */
import type { ClimbStep, WorkshopItem } from '../types';
import { resources } from '../common/utils';

// «Подъём»: рогалик с постоянной прокачкой. Усложнения ступеней складываются: на пятой действуют все первые пять.
// change меняет правила забега (копию CLIMB_RULES из config/difficulty)
export const CLIMB_STEPS: ClimbStep[] = [
  { name: 'Подножие', text: 'Одно сердце, а фигуры и боссы быстрее обычного', change() {} },
  {
    name: 'Осыпь',
    text: 'Мусор сам поднимается каждые 20 секунд',
    change: d => (d.run.rising = 20000),
  },
  {
    name: 'Шутники',
    text: 'Пакости вдвое чаще и уже с первого этажа',
    change: d => (d.prankPace = 0.5),
  },
  {
    name: 'Толстые шкуры',
    text: 'У боссов на 20% больше здоровья',
    change: d => (d.boss.hp *= 1.2),
  },
  {
    name: 'Строгий учитель',
    text: 'Ошибки в викторине поднимают на ряд больше',
    change: d => (d.quizGarbage = 1),
  },
  {
    name: 'Тонкий воздух',
    text: 'Фигуры стартуют на уровень быстрее',
    change: d => d.startLevel++,
  },
  {
    name: 'Жадный лавочник',
    text: 'В лавке всё дороже в полтора раза',
    change: d => (d.shop = 1.5),
  },
  { name: 'Сговор', text: 'Босс кидает ещё и предмет соседа', change: d => (d.steal = true) },
  { name: 'Дурной глаз', text: 'На каждом этаже своё проклятие', change: d => (d.cursed = true) },
  { name: 'Вершина', text: 'Боссы в ярости с самого начала', change: d => (d.rage = true) },
];

// осколки: сколько дают, и прибавка за каждую ступень
export const SHARDS = { room: 2, boss: 5, win: 20, perStep: 0.15 };

// мастерская: покупается навсегда. cost: цена каждого уровня
const workshop = {
  heart: {
    name: 'Крепкое сердце',
    icon: 'heart',
    cost: [20, 50],
    text: n => `В начале забега сердец больше на ${n}`,
  },
  pouch: {
    name: 'Запас в дорогу',
    icon: 'gunpowder',
    cost: [8, 16, 28],
    text: n => `В начале забега ${resources(n * 6)}`,
  },
  grip: {
    name: 'Цепкие пальцы',
    icon: 'hourglass',
    cost: [12, 24],
    text: n => `На дне у фигуры на 0,${n} с больше`,
  },
  fed: { name: 'Сытый кот', icon: 'cat', cost: [10], text: () => 'Забег начинается с трёх рыб' },
  deck: {
    name: 'Щедрая колода',
    icon: 'table',
    cost: [15, 30],
    text: n => `Бесплатных замен на каждом этаже: ${n}`,
  },
  plan: {
    name: 'Старый чертёж',
    icon: 'clock',
    cost: [25],
    text: () => 'Один случайный чертёж сразу',
  },
  friend: {
    name: 'Друг лавочника',
    icon: 'coin',
    cost: [30],
    text: () => 'В лавке всё дешевле на 15%',
  },
  start: {
    name: 'Стартовая сборка',
    icon: 'rainbow',
    cost: [35],
    text: () => 'Редкая причмочка на выбор в начале забега',
  },
  slot: {
    name: 'Лишний карман',
    icon: 'chest',
    cost: [40],
    text: () => 'Редких причмочек можно носить на одну больше',
  },
  fourth: {
    name: 'Четвёртая карта',
    icon: 'star',
    cost: [45],
    text: () => 'Причмочки на выбор из четырёх, а не из трёх',
  },
} satisfies Record<string, WorkshopItem>;
export const WORKSHOP: Record<keyof typeof workshop, WorkshopItem> = workshop;
