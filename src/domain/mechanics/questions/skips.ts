/** штраф за пропущенный вопрос: фигура легла с замком, а ответа не было */
import { decimal, plural, seconds } from '../../common/utils';
import { SKIP_PENALTY } from '../../config/modes/quiz-questions';
import { emit } from '../../events/events';
import { stage } from '../../ports/ports';
import { quiz } from '../../state/state';
import { isLocked } from '../../rules/quiz';
import { skipRows, skipTitle } from '../../rules/skips';
import { pushJunkRows } from '../field/garbage';

// Фигура закрепилась. Ошибка и верный ответ замок снимают, поэтому здесь остаётся только пропуск.
export function noteSkip() {
  quiz.missed = isLocked();
}

// Перед новой фигурой: ряды уже убраны, очки посчитаны, а поле свободно.
// Партия закончилась на этой фигуре: новой не будет, и штрафа тоже.
export function punishSkip() {
  const { missed } = quiz;
  quiz.missed = false;
  if (!missed) return;
  stage.play({ kind: 'stop', title: skipTitle(), effects: buryPlayer(), isLong: !quiz.skipped });
  quiz.streak = 0;
  quiz.skipped++;
  quiz.skipsInRow++;
}

function buryPlayer() {
  const rows = skipRows();
  pushJunkRows(rows);
  quiz.slowLeft = 0;
  quiz.hasteLeft = SKIP_PENALTY.hasteMs;
  emit('sound', 'prank');
  return [
    '+' + plural(rows, 'мусорный ряд', 'мусорных ряда', 'мусорных рядов'),
    `Падение ×${decimal(SKIP_PENALTY.haste)} на ${seconds(SKIP_PENALTY.hasteMs)}`,
  ];
}
