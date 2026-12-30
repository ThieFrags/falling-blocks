/** Пожиратель фигур: кнопки стенда, каждый приём прямо сейчас */
import { COLORS, PIECE, SHAPES } from '../../../config/shared/piece-shapes';
import { EATER, EATER_LEFTOVERS, EATER_MS } from '../../../config/modes/legend-eater';
import { after, emit } from '../../../arena/battle';
import { fits } from '../../../arena/flight';
import type { LegendTrick } from '../../../arena/legend';
import { pickBud } from '../../../arena/mechanics/body-growth';
import { pickSpot } from '../../../arena/mechanics/body-jump';
import { digest } from '../../../arena/mechanics/digestion';
import { type EaterBattle, isLastBite, mouthAt } from './eater-state';
import { eat, fakeBlocks, jump, missOrder, orderIfHungry, placeOrder, ripen, springTrap } from './eater-turn';

const nothing = () => {};

// Фигура уже в полёте, а тело или кусок оказались на её месте: когда приём доигран, поднимаем её, пока не поместится
function liftFlyer(battle: EaterBattle) {
  after(battle, 0, () => {
    const { field, flyer, steps } = battle;
    if (steps.length) {
      liftFlyer(battle);
      return;
    }
    // в последней стадии пасть не закрывается и посреди полёта
    if (isLastBite(battle)) orderIfHungry(battle);
    if (!flyer) return;
    while (!fits(field, flyer)) {
      if (flyer.y + flyer.m.length <= 0) return;
      flyer.y--;
    }
  });
}

// заказ нужен, даже если до пасти сейчас не дойти: приём показываем в любом случае
const ensureOrder = (battle: EaterBattle) => {
  if (!battle.order) placeOrder(battle, ['up', 'left', 'right']);
  battle.order ??= { t: battle.queue.next[0].t, left: EATER.order.moves };
  battle.rest = null;
  return battle.order;
};

function treat(battle: EaterBattle, isRight: boolean, willSnag = false) {
  const order = ensureOrder(battle),
    t = isRight ? order.t : (order.t + 1) % SHAPES.length;
  eat(battle, fakeBlocks(mouthAt(battle, battle.side), COLORS[t]), { t, look: COLORS[t] }, willSnag);
  liftFlyer(battle);
}

export const eaterTricks: LegendTrick<EaterBattle>[] = [
  {
    id: 'order-up',
    name: 'Заказ',
    text: 'Открывает пасть вверх и просит фигуру из «Дальше» или Hold',
    run: battle => placeOrder(battle, ['up']),
  },
  {
    id: 'order-side',
    name: 'Пасть вбок',
    text: 'Открывает пасть влево, вправо или вниз, если туда можно дотянуться',
    run: battle => placeOrder(battle, ['left', 'right', 'down']),
  },
  {
    id: 'feed',
    name: 'Накормить',
    text: 'Верная фигура: подавился, наросты отвалились, ход пропускает',
    run: battle => treat(battle, true),
  },
  {
    id: 'wrong',
    name: 'Чужая фигура',
    text: 'Съел без урона, на боку почка: через ход станет наростом',
    run: battle => treat(battle, false),
  },
  {
    id: 'miss',
    name: 'Пропустить заказ',
    text: 'Грызёт ближайшие блоки и плюёт мусором в отмеченные столбцы',
    run(battle) {
      ensureOrder(battle);
      missOrder(battle);
      liftFlyer(battle);
    },
  },
  {
    id: 'grow',
    name: 'Нарост',
    text: 'Отращивает почку на свободном боку, твёрдой она станет после укладки',
    run(battle) {
      const { field, body, side } = battle;
      battle.bud ??= pickBud(field, body, { max: EATER.maxGrowths, topRows: EATER.topRows, keepSide: side });
      if (battle.bud)
        emit(battle, { kind: 'budded', cell: [body.x + battle.bud[0], body.y + battle.bud[1]] });
      after(battle, EATER_MS.grimace);
    },
  },
  {
    id: 'jump',
    name: 'Прыжок',
    text: 'Перескакивает на свободное место, а если его нет, поворачивает пасть',
    run(battle) {
      const { field, body } = battle;
      battle.order = null;
      jump(battle, battle.nextSpot ?? pickSpot(field, body, { ...EATER.jump, topRows: EATER.topRows }));
      liftFlyer(battle);
    },
  },
  {
    id: 'trap',
    name: 'Поймать',
    text: 'Ловушка сработала: критический удар, вырывается и отпрыгивает',
    run(battle) {
      springTrap(battle, nothing);
      liftFlyer(battle);
    },
  },
  {
    id: 'snag',
    name: 'Подавился и попался',
    text: 'Последняя стадия: три метки закрыты, а верная фигура застряла в пасти. Урон за кормление и за ловушку',
    run(battle) {
      if (isLastBite(battle)) treat(battle, true, true);
    },
  },
  {
    id: 'burp',
    name: 'Отрыжка',
    text: 'Возвращает съеденное кусками; если в животе пусто, вернёт квадрат',
    run(battle) {
      if (!battle.meals.length) {
        const meal = { t: PIECE.O, look: COLORS[PIECE.O] };
        battle.meals.push(digest(battle.field, meal, EATER_LEFTOVERS, EATER.digestMoves));
      }
      battle.meals[0].left = 1;
      ripen(battle, nothing);
      liftFlyer(battle);
    },
  },
];
