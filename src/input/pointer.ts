/** мышь: выбор блока киркой */
import { clamp } from '../common/utils';
import { game, tools } from '../core/state';
import { cancelQuiz } from '../features/answers';
import { confirmAim } from '../features/tools';
import { boardRect } from '../render/canvas';
import { $ } from '../render/dom';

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
