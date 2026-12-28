/** достижения и что они открывают */
import type { Achievement } from '../types';

// Достижения: каждое открывает новую причмочку. Нынешние причмочки открыты всегда.
// scope: когда счёт начинается заново (game партия, fight бой, shop лавка, total никогда)
const achievements = {
  spin: {
    name: 'Юла',
    text: 'Сделай 3 T-spin за одну партию',
    need: 3,
    scope: 'game',
    opens: 'patience',
  },
  shopper: {
    name: 'Хороший клиент',
    text: 'Купи 3 вещи в одной лавке',
    need: 3,
    scope: 'shop',
    opens: 'discount',
  },
  digger: {
    name: 'Археолог',
    text: 'Пройди комнату «Раскопки» 3 раза',
    need: 3,
    scope: 'total',
    opens: 'holey',
  },
  parry: {
    name: 'Теннисист',
    text: 'Отбей в босса 5 предметов за один бой',
    need: 5,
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
  combo: { name: 'Без остановки', text: 'Собери комбо ×5', need: 1, scope: 'game', opens: 'runup' },
} satisfies Record<string, Achievement>;
export const ACHIEVEMENTS: Record<keyof typeof achievements, Achievement> = achievements;
