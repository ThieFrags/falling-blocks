/** плашка о пакости над полем */
import { PRANKS } from '../../domain/content/pranks';
import { game, prank } from '../../domain/state/state';
import { $, el } from '../common/dom';
import { icon } from '../canvas/icons';

// Плашка над полем: какая пакость идёт и сколько фигур осталось.
export function renderPrank() {
  const kind = prank.next || (prank.left ? prank.kind : game.piece?.prank),
    box = $('prank'),
    on = !!kind && ['play', 'quiz', 'aim', 'pause'].includes(game.state);
  box.hidden = !on;
  if (!on) return;
  if (box.dataset.kind !== kind) {
    box.dataset.kind = kind;
    box.replaceChildren(icon(PRANKS[kind].icon), el('span'));
  }
  const left = prank.left + (game.piece.prank === kind ? 1 : 0);
  box.classList.toggle('soon', !!prank.next);
  const text =
    PRANKS[kind].name + (prank.next ? ' через ' + Math.ceil(prank.warn / 1000) : left > 1 ? ' ×' + left : '');
  if (box.lastChild.textContent !== text) box.lastChild.textContent = text;
}
