/** мусор снизу, огонь и зонт */
import { shuffle } from '../../common/random';
import { BOARD_COLUMNS, LAST_ROW } from '../../config/shared/board-size';
import { CLIMB_STEP_POWER } from '../../config/modes/climb-steps';
import { UPGRADES_POWER } from '../../config/modes/rogue-upgrades';
import { emit } from '../../events/events';
import { game, run } from '../../state/state';
import { difficulty } from '../../rules/difficulty';
import { hasRelic, perk } from '../../rules/perks';
import { cellsWhere, junkRow } from '../../engine/board';
import { unstick } from '../../engine/movement';

// защита от первой пакости в комнате
export function umbrellaBlocks() {
  if (!hasRelic('umbrella') || run.umbrellaUsed) return false;
  run.umbrellaUsed = true;
  emit('bonus', 'Зонт отразил пакость!');
  emit('sound', 'deflect');
  return true;
}

// «Моль» второго уровня съедает каждый третий мусорный ряд
function mothEats() {
  const { eatFromLevel, eatEvery } = UPGRADES_POWER.holey;
  if (perk('holey') < eatFromLevel || ++run.junkRaised % eatEvery) return false;
  emit('bonus', 'Моль съела ряд!');
  return true;
}

// Ступень «Крепкий мусор»: в комнатах каждый третий ряд с кристаллом, такой собирают дважды.
// В «Раскопках» нет: там считают серые клетки, а кристалл остался бы лишним.
function nextJunkRow() {
  const row = junkRow();
  if (!difficulty().hardJunk || run.phase !== 'room' || run.type === 'dig') return row;
  if (++run.hardJunkRaised % CLIMB_STEP_POWER.hardJunkEvery) return row;
  const [column] = shuffle([...row.keys()].filter(x => row[x]));
  return row.map((cell, x) => (x === column ? 'hard' : cell));
}

// только ряды: фигуру, если она на поле, поправит тот, кто зовёт
export function pushJunkRows(n: number) {
  for (let i = 0; i < n; i++) {
    if (mothEats()) continue;
    game.grid.shift();
    game.grid.push(nextJunkRow());
  }
}

export function raiseGarbage(n: number) {
  if (umbrellaBlocks()) n--;
  pushJunkRows(n);
  if (n <= 0) return;
  emit('sound', 'thud');
  unstick();
}

export function burnBottomRows(n: number) {
  const cells = cellsWhere((c, x, y) => c && y > LAST_ROW - n);
  if (!cells.length) return;
  emit('sparks', cells);
  emit('blast', 1);
  for (let i = 0; i < n; i++) {
    game.grid.pop();
    game.grid.unshift(Array(BOARD_COLUMNS).fill(null));
  }
  unstick();
}
