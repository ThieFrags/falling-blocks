/** мусор снизу, огонь и зонт */
import { BOARD_COLUMNS, LAST_ROW } from '../../config/shared/board-size';
import { emit } from '../../events/events';
import { game, run } from '../../state/state';
import { hasRelic } from '../../rules/perks';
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

// только ряды: фигуру, если она на поле, поправит тот, кто зовёт
export function pushJunkRows(n: number) {
  for (let i = 0; i < n; i++) {
    game.grid.shift();
    game.grid.push(junkRow());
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
