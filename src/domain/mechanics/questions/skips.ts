/** штраф за пропущенный вопрос: фигура легла с замком, а ответа не было */
import { decimal, plural, seconds } from '../../common/utils';
import { BOSS_SKIP_PENALTY } from '../../config/modes/boss-fight';
import { SKIP_PENALTY } from '../../config/modes/quiz-questions';
import { emit } from '../../events/events';
import { stage } from '../../ports/ports';
import { boss, quiz } from '../../state/state';
import { isBossFight } from '../../rules/boss';
import { isLocked } from '../../rules/quiz';
import { bossSkipPenalty, skipRows, skipTitle } from '../../rules/skips';
import { healBoss } from '../bosses/boss';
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
  if (!missed || boss.dying) return;
  const effects = isBossFight() ? angerBoss() : buryPlayer();
  stage.play({ kind: 'stop', title: skipTitle(), effects, isLong: !quiz.skipped });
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

function angerBoss() {
  const { heal, isRageNew } = bossSkipPenalty();
  if (heal) healBoss(heal);
  boss.rageLeft = BOSS_SKIP_PENALTY.rageMs;
  emit('bossMood', 'laugh');
  return [
    ...(heal ? [`Босс: +${heal} здоровья`] : []),
    ...(isRageNew ? [`Ярость босса на ${seconds(BOSS_SKIP_PENALTY.rageMs)}`] : []),
  ];
}
