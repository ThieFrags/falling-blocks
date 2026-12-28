/** переключение экранов и окно поверх поля */
import { $, el } from '../common/dom';

export function showScreen(name) {
  document.body.dataset.screen = name;
  $('menuScreen').hidden = name !== 'menu';
  $('bossScreen').hidden = name !== 'boss';
  $('climbScreen').hidden = name !== 'climb';
  $('gameScreen').hidden = name !== 'game';
  $('pause').hidden = name !== 'game';
  $('over').hidden = true;
}

// окно поверх поля: пауза или проигрыш
export function showOverlay(text, button, dead, won) {
  $('msg').textContent = text;
  $('pauseBuild').hidden = true;
  $('start').textContent = button;
  $('over').classList.toggle('dead', dead);
  $('over').classList.toggle('won', !!won);
  $('skull').hidden = !dead;
  $('result').hidden = !dead && !won;
  $('over').hidden = false;
}

export function renderResult(rows, record) {
  $('result').textContent = '';
  for (const [name, value] of Object.entries(rows)) {
    const row = el('div');
    row.append(el('dt', '', name), el('dd', '', value));
    $('result').append(row);
  }
  if (record) $('result').append(el('div', 'record', 'Новый рекорд!'));
}
