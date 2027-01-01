/** Пожиратель и сувениры: динамит в пасти это вкусно, а ловушку водой не закрыть */
import { after, emit } from '../../../arena/battle';
import { NO_PIECE } from '../../../arena/field';
import type { LegendSouvenirs } from '../../../arena/legend';
import { clearRows } from '../../../arena/mechanics/clear-rows';
import { touches } from '../../../arena/mechanics/piece-reach';
import { type Plot, wholeField } from '../../../arena/mechanics/plots';
import { trapMarks } from '../../../arena/mechanics/side-trap';
import { type EaterBattle, TNT_MEAL, eaterMs, isLastBite, openMouth } from './eater-state';
import { enjoy, hop } from './eater-turn';

// под боссом тоже лежат блоки
const around = ({ field }: EaterBattle): Plot => ({ ...wholeField(field), isThrough: true });

export const EATER_SOUVENIRS: LegendSouvenirs<EaterBattle> = {
  plots: battle => [around(battle)],
  focus: around,
  settle: (battle, _filled, done) => clearRows(battle, { done }),
  // последнюю метку ловушки закрывает только фигура
  canFlood: ({ field, body }, cell) =>
    !touches(
      [cell],
      trapMarks(field, body).map(mark => mark.cell),
    ),
  feedTnt(battle, [x, y]) {
    if (!touches([[x, y]], openMouth(battle))) return false;
    const look = TNT_MEAL.look;
    emit(battle, {
      kind: 'swallowed',
      blocks: [{ x, y, look, piece: NO_PIECE }],
      t: TNT_MEAL.t,
      look,
      isRight: true,
    });
    after(battle, eaterMs(battle, 'swallow'), () => {
      enjoy(battle);
      if (battle.status !== 'play') return;
      after(battle, eaterMs(battle, 'choke'), () => {
        if (isLastBite(battle)) hop(battle);
      });
    });
    return true;
  },
};
