/** счёт и серия */
import { game, quiz, rhythm } from '../../domain/state/state';
import { isLocked } from '../../domain/rules/quiz';
import { isRhythm } from '../../domain/rules/rhythm';
import { $ } from '../common/dom';

export function setText(id, value) {
  const e = $(id);
  if (e.textContent !== String(value)) e.textContent = value;
}

// большое число: размер шрифта зависит от длины, см. styles/game
export function setScore(id, value) {
  const text = value.toLocaleString('ru');
  setText(id, text);
  $(id).style.setProperty('--len', text.length);
}

export function renderHud() {
  setScore('score', game.score);
  setText('lines', game.lines);
  setText('level', game.level);
  setScore('best', Math.max(game.best, game.score));
  $('badge').hidden = !isLocked() || ['over', 'idle', 'quiz'].includes(game.state);
  renderStreak();
}

// серия верных ответов, а в ритме без вопросов серия точных нажатий
export function renderStreak() {
  const counting = isRhythm() && !quiz.enabled,
    pips = $('pips');
  setText('streakName', counting ? 'Комбо' : 'Серия');
  if (counting) setText('streak', '×' + rhythm.combo);
  else if (!quiz.enabled) setText('streak', '—');
  else setText('streak', quiz.streak + (quiz.slowLeft ? ' ⏳' + Math.ceil(quiz.slowLeft / 1000) : ''));
  pips.hidden = !quiz.enabled;
  // пять ступенек: на третьей замедление, на пятой лазер
  if (pips.dataset.value === String(quiz.streak)) return;
  pips.dataset.value = quiz.streak;
  [...pips.children].forEach((pip, i) => pip.classList.toggle('on', i < quiz.streak));
}
