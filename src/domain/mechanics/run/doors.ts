/** двери между комнатами и сундук */
import type { RewardKind, RoomType } from '../../types';
import { dice, shuffle } from '../../common/random';
import { keys, resources } from '../../common/utils';
import { CHEST_CHANCE } from '../../config/modes/rogue-rooms';
import { SHOP_DOOR } from '../../config/modes/rogue-shop-prices';
import { UPGRADER_DOOR } from '../../config/modes/rogue-upgrader';
import { BOSSES } from '../../content/bosses';
import { DOOR_REWARDS, FLOOR_CURSES, ROOMS } from '../../content/cards';
import { run } from '../../state/state';
import { difficulty } from '../../rules/difficulty';
import { openChoice } from '../rewards/choice';
import { offerRelics } from '../rewards/rewards';
import { pickRoomType, startRoom } from './rooms';
import { startRunBoss } from './run-boss';
import { keepOffer, keepRolls } from './run-save';
import { openShop } from '../rewards/shop';
import { openUpgrader, startUpgrade } from '../rewards/upgrader';
import { stockTotal } from '../tools/stock';

// За второй дверью иногда лавка, UPGRADER или сундук вместо боя. Лавка и машина делят один бросок
export function secondDoor(first: RoomType): RoomType {
  const { fromFloor, chance, sureByFloor } = UPGRADER_DOOR;
  if (++run.shopDry > SHOP_DOOR.maxFloorsWithout) return 'shop';
  if (!run.sawUpgrader && run.floor >= sureByFloor) return 'upgrader';
  const roll = dice();
  if (roll < SHOP_DOOR.chance) return 'shop';
  if (run.floor >= fromFloor && roll < SHOP_DOOR.chance + chance) return 'upgrader';
  return dice() < CHEST_CHANCE ? 'chest' : pickRoomType([run.type, first]);
}

export function openChest() {
  const curse = shuffle(keys(FLOOR_CURSES))[0];
  run.curse = curse;
  offerRelics(
    'Причмочка из сундука',
    startRunBoss,
    'Проклятие до конца этажа: ' + FLOOR_CURSES[curse].toLowerCase(),
  );
}

export const PEACEFUL: Partial<Record<RoomType, () => void>> = {
  chest: () => keepOffer('chest', openChest),
  shop: () => keepOffer('shop', () => openShop(startRunBoss)),
  upgrader: () => keepOffer('upgrader', () => openUpgrader(startRunBoss)),
};

// рычаг UPGRADER: загрузка не меняет, где встанет стрелка
export const pullLever = () => keepRolls('spin', startUpgrade);

export function openDoors() {
  const first = pickRoomType([run.type]),
    second = secondDoor(first),
    rewards = shuffle<RewardKind>(['supplies', 'heal']);
  run.room = 1;
  if (second === 'upgrader') run.sawUpgrader = true;
  openChoice({
    title: 'Куда пойдём?',
    text: 'После комнаты ждёт ' + BOSSES[run.bosses[run.floor - 1]].name,
    options: [first, second].map((type, i) => ({
      icon: ROOMS[type].icon,
      name: ROOMS[type].name,
      kind: ROOMS[type].kind ?? DOOR_REWARDS[rewards[i]].name,
      text: ROOMS[type].text(run.floor, difficulty().run.floors),
      note:
        type === 'shop'
          ? 'Сейчас у тебя ' + resources(stockTotal())
          : type in PEACEFUL
            ? ''
            : 'Награда: ' + DOOR_REWARDS[rewards[i]].text.toLowerCase(),
      rare: type in PEACEFUL,
      pick: PEACEFUL[type] ?? (() => startRoom(type, rewards[i])),
    })),
  });
}
