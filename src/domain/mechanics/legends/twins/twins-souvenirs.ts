/** Близнецы и сувениры: половины живут отдельно, удар достаётся тому глазу, у чьей половины сработало */
import type { Point } from '../../../types';
import { TWINS } from '../../../config/modes/legend-twins';
import { CLEAR_MS, rowDamage } from '../../../arena/mechanics/clear-rows';
import type { LegendSouvenirs } from '../../../arena/legend';
import type { Plot } from '../../../arena/mechanics/plots';
import { type Side, SIDES, clearHalves, middleRow, sideOfRow } from '../../../arena/mechanics/split-field';
import { wound } from './twins-attacks';
import { type TwinsBattle, favouriteOf, survivorOf } from './twins-battle';

const halfPlot = ({ field }: TwinsBattle, side: Side): Plot => ({
  dir: side,
  lanes: [...Array(TWINS.field.width).keys()],
  start: middleRow(field) - (side === 'up' ? 1 : 0),
});

// куда летит фигура, а пока она ждёт, куда её отправил бы пробел
const sideOf = (battle: TwinsBattle): Side =>
  battle.wait || !battle.flyer ? favouriteOf(battle) : (battle.flyer.dir as Side);

export const TWINS_SOUVENIRS: LegendSouvenirs<TwinsBattle> = {
  plots: battle => SIDES.map(side => halfPlot(battle, side)),
  focus: battle => halfPlot(battle, sideOf(battle)),
  settle: (battle, _filled, done) =>
    clearHalves(battle, {
      ms: CLEAR_MS,
      cleared: (side, lines, at) => wound(battle, side, rowDamage(lines), at),
      done,
    }),
  takeHit(battle, points, source, at) {
    const aimed = at && sideOfRow(battle.field, Math.round(at[1])),
      side = survivorOf(battle) ?? aimed ?? favouriteOf(battle);
    // цифра всплывает у того глаза, которому больно
    const { width, height } = battle.field,
      place: Point = aimed === side ? at! : [width / 2, side === 'up' ? 0 : height - 1];
    wound(battle, side, points, place, source);
  },
  refusesTnt: ({ isPair }) => (isPair ? 'Фигур сейчас две, динамитом их не подменить' : null),
  flying: ({ flyer, partner }) => [flyer, partner?.flyer].filter(piece => piece != null),
};
