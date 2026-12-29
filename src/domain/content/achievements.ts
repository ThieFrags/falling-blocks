/** достижения и что они открывают */
import type { Achievement } from '../types';
import { plural } from '../common/utils';
import { ACHIEVEMENT_GOALS } from '../config/shared/achievement-goals';

// Достижения: каждое открывает новую причмочку. Нынешние причмочки открыты всегда.
// scope: когда счёт начинается заново (game партия, fight бой, shop лавка, total никогда)
const achievements = {
  spin: {
    name: 'Юла',
    text: `Сделай ${ACHIEVEMENT_GOALS.tSpinsPerMatch} T-spin за одну партию`,
    need: ACHIEVEMENT_GOALS.tSpinsPerMatch,
    scope: 'game',
    opens: 'patience',
  },
  shopper: {
    name: 'Хороший клиент',
    text: `Купи ${plural(ACHIEVEMENT_GOALS.purchasesPerShop, 'вещь', 'вещи', 'вещей')} в одной лавке`,
    need: ACHIEVEMENT_GOALS.purchasesPerShop,
    scope: 'shop',
    opens: 'discount',
  },
  digger: {
    name: 'Археолог',
    text: `Пройди комнату «Раскопки» ${plural(ACHIEVEMENT_GOALS.digRooms, 'раз', 'раза', 'раз')}`,
    need: ACHIEVEMENT_GOALS.digRooms,
    scope: 'total',
    opens: 'holey',
  },
  parry: {
    name: 'Теннисист',
    text: `Отбей в босса ${plural(ACHIEVEMENT_GOALS.deflectsPerFight, 'предмет', 'предмета', 'предметов')} за один бой`,
    need: ACHIEVEMENT_GOALS.deflectsPerFight,
    scope: 'fight',
    opens: 'echo',
  },
  brink: {
    name: 'На волоске',
    text: 'Победи босса в рогалике с последним сердцем',
    need: 1,
    scope: 'fight',
    opens: 'breath',
  },
  dry: {
    name: 'Сухим из воды',
    text: 'Победи Капитана Спрута, не поймав ни одной кляксы',
    need: 1,
    scope: 'fight',
    opens: 'tentacle',
  },
  chain: {
    name: 'Домино',
    text: 'Устрой цепную реакцию из двух цветных взрывов',
    need: 1,
    scope: 'game',
    opens: 'spread',
  },
  jelly: {
    name: 'Кондитер',
    text: 'Залей желе две пустоты одной фигурой',
    need: 1,
    scope: 'game',
    opens: 'friend',
  },
  winner: {
    name: 'Верхний этаж',
    text: 'Пройди весь забег',
    need: 1,
    scope: 'game',
    opens: 'sack',
  },
  combo: {
    name: 'Без остановки',
    text: `Собери комбо ×${ACHIEVEMENT_GOALS.comboMoves}`,
    need: 1,
    scope: 'game',
    opens: 'runup',
  },
} satisfies Record<string, Achievement>;
export const ACHIEVEMENTS: Record<keyof typeof achievements, Achievement> = achievements;
