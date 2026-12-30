/** двери между комнатами и сундук */
import type { RewardKind, RoomType } from '../../types';
import { dice, shuffle } from '../../common/random';
import { keys, resources } from '../../common/utils';
import { CHEST_CHANCE } from '../../config/modes/rogue-rooms';
import { SHOP_DOOR } from '../../config/modes/rogue-shop-prices';
import { BOSSES } from '../../content/bosses';
import { DOOR_REWARDS, FLOOR_CURSES, ROOMS } from '../../content/cards';
import { run } from '../../state/state';
import { difficulty } from '../../rules/difficulty';
import { openChoice } from '../rewards/choice';
import { offerRelics } from '../rewards/rewards';
import { pickRoomType, startRoom } from './rooms';
import { startRunBoss } from './run-boss';
import { openShop } from '../rewards/shop';
import { stockTotal } from '../tools/stock';

// за второй дверью иногда лавка или сундук вместо боя
export function secondDoor(first: RoomType): RoomType {
  if (++run.shopDry > SHOP_DOOR.maxFloorsWithout || dice() < SHOP_DOOR.chance) return 'shop';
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

export const PEACEFUL: Partial<Record<RoomType, () => void>> = { chest: openChest, shop: openShop };

export function openDoors() {
  const first = pickRoomType([run.type]),
    second = secondDoor(first),
    rewards = shuffle<RewardKind>(['card', 'relic', 'heal']);
  run.room = 1;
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
          : type === 'chest'
            ? ''
            : 'Награда: ' + DOOR_REWARDS[rewards[i]].text.toLowerCase(),
      rare: type in PEACEFUL || rewards[i] === 'relic',
      pick: PEACEFUL[type] ?? (() => startRoom(type, rewards[i])),
    })),
  });
}
