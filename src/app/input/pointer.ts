/** мышь: выбор блока киркой */
import { clamp } from '../../domain/common/utils';
import { game, tools } from '../../domain/state/state';
import { cancelQuiz } from '../../domain/mechanics/answers';
import { confirmAim } from '../../domain/mechanics/tools';
import { $ } from '../common/dom';
import { boardRect } from '../canvas/canvas';

export function initPointer() {
  // клик киркой по блоку
  $('board').addEventListener('pointerdown', e => {
    if (game.state !== 'aim') return;
    e.preventDefault();
    const r = boardRect();
    tools.aim = {
      x: clamp(Math.floor(((e.clientX - r.left) / r.width) * 10), 0, 9),
      y: clamp(Math.floor(((e.clientY - r.top) / r.height) * 20), 0, 19),
    };
    confirmAim();
  });
  $('quiz').onsubmit = e => e.preventDefault();
  $('skip').onclick = () => {
    cancelQuiz();
  };
}
