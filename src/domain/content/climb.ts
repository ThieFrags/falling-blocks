/** «Подъём»: ступени, осколки, мастерская */
import type { ClimbStep, WorkshopItem } from '../types';
import { percent, resources, seconds, secondsShort } from '../common/utils';
import { CLIMB_STEP_POWER } from '../config/modes/climb-steps';
import { FIRST_RISING_MS } from '../config/modes/rogue-floors';
import { WORKSHOP_POWER } from '../config/modes/climb-workshop';
import { runIncome } from './cards';

// «Подъём»: рогалик с постоянной прокачкой. Усложнения ступеней складываются: на пятой действуют все первые пять.
// change меняет правила забега (копию CLIMB_RULES из config/modes/climb-steps)
export const CLIMB_STEPS: ClimbStep[] = [
  { name: 'Подножие', text: 'Одно сердце, а фигуры и боссы быстрее обычного', change() {} },
  {
    name: 'Осыпь',
    text: `В комнатах мусор сам поднимается каждые ${seconds(CLIMB_STEP_POWER.risingMs)}, первый раз через ${secondsShort(FIRST_RISING_MS)}`,
    change: d => (d.run.rising = CLIMB_STEP_POWER.risingMs),
  },
  {
    name: 'Шутники',
    text: 'Пакости вдвое чаще и уже с первого этажа',
    change: d => (d.prankPace = CLIMB_STEP_POWER.prankPace),
  },
  {
    name: 'Толстые шкуры',
    text: `У боссов на ${percent(CLIMB_STEP_POWER.bossHealth - 1)}% больше здоровья`,
    change: d => (d.boss.hp *= CLIMB_STEP_POWER.bossHealth),
  },
  {
    name: 'Крепкий мусор',
    text: 'В комнатах каждый третий мусорный ряд с кристаллом: собери его дважды. В «Раскопках» их нет',
    change: d => (d.hardJunk = true),
  },
  {
    name: 'Тонкий воздух',
    text: 'Фигуры стартуют на уровень быстрее',
    change: d => (d.startLevel += CLIMB_STEP_POWER.startLevels),
  },
  {
    name: 'Жадный лавочник',
    text: 'В лавке всё дороже в полтора раза',
    change: d => (d.shop = CLIMB_STEP_POWER.shopPrices),
  },
  { name: 'Сговор', text: 'Босс знает ещё и приём соседа', change: d => (d.steal = true) },
  { name: 'Дурной глаз', text: 'На каждом этаже своё проклятие', change: d => (d.cursed = true) },
  { name: 'Вершина', text: 'Боссы в ярости с самого начала', change: d => (d.rage = true) },
];

// мастерская: покупается навсегда. цены и сила: config/modes/climb-workshop
const workshop = {
  heart: {
    name: 'Крепкое сердце',
    icon: 'heart',
    cost: WORKSHOP_POWER.heart.prices,
    text: n => `В начале забега сердец больше на ${n * WORKSHOP_POWER.heart.hearts}`,
  },
  pouch: {
    name: 'Запас в дорогу',
    icon: 'gunpowder',
    cost: WORKSHOP_POWER.pouch.prices,
    text: n => `В начале забега ${resources(runIncome(n * WORKSHOP_POWER.pouch.resources))}`,
  },
  grip: {
    name: 'Цепкие пальцы',
    icon: 'hourglass',
    cost: WORKSHOP_POWER.grip.prices,
    text: n => `На дне у фигуры на ${secondsShort(n * WORKSHOP_POWER.grip.landingMs)} с больше`,
  },
  fed: {
    name: 'Сытый кот',
    icon: 'cat',
    cost: WORKSHOP_POWER.fed.prices,
    text: () => 'Кот приходит сразу с тремя рыбами',
  },
  deck: {
    name: 'Щедрая колода',
    icon: 'table',
    cost: WORKSHOP_POWER.deck.prices,
    text: n => `Бесплатных замен на каждом этаже: ${n * WORKSHOP_POWER.deck.freeRerolls}`,
  },
  plan: {
    name: 'Старый чертёж',
    icon: 'clock',
    cost: WORKSHOP_POWER.plan.prices,
    text: () => 'Ещё один случайный сувенир в начале забега',
  },
  friend: {
    name: 'Друг лавочника',
    icon: 'coin',
    cost: WORKSHOP_POWER.friend.prices,
    text: () => `В лавке всё дешевле на ${percent(WORKSHOP_POWER.friend.priceShare)}%`,
  },
  start: {
    name: 'Стартовая сборка',
    icon: 'rainbow',
    cost: WORKSHOP_POWER.start.prices,
    text: () => 'Редкая причмочка на выбор в начале забега',
  },
  slot: {
    name: 'Лишний карман',
    icon: 'chest',
    cost: WORKSHOP_POWER.slot.prices,
    text: () => 'Редких причмочек можно носить на одну больше',
  },
  fourth: {
    name: 'Четвёртая карта',
    icon: 'star',
    cost: WORKSHOP_POWER.fourth.prices,
    text: () => 'Причмочки на выбор из четырёх, а не из трёх',
  },
} satisfies Record<string, WorkshopItem>;
export const WORKSHOP: Record<keyof typeof workshop, WorkshopItem> = workshop;
