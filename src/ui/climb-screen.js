/** ступени и мастерская */
import { clearShows } from '../fx/shows';
import { leaveBoss } from '../features/boss';
import { run, game, climb } from '../core/state';
import { hideChoice, clickSound } from './choice-screen';
import { renderBossPanel } from './boss-panel';
import { renderRunPanel } from './run-panel';
import { applyTheme } from './theme';
import { PACKS } from '../data/packs';
import { showScreen } from './screens';
import { $, el } from '../core/utils';
import { CLIMB_STEPS, WORKSHOP } from '../data/climb';
import { describeSpeed } from '../features/difficulty';
import { climbRules, saveClimb, workshopPrice, buyWorkshop } from '../features/climb';
import { infoRow, levelPips, pictureOf } from './components';
import { icon } from '../render/icons';
import { initAudio } from '../audio/synth';
import { startGame, openMenu } from '../engine/game';

// Экран «Подъёма»: слева ступени, справа мастерская.
export function openClimbScreen() {
  clearShows();
  leaveBoss();
  run.active = false;
  game.state = 'idle';
  hideChoice();
  renderBossPanel();
  renderRunPanel();
  applyTheme(PACKS.climb.theme);
  showScreen('climb');
  renderClimb();
}

export function renderClimb() {
  $('climbShards').textContent = climb.shards;
  $('climbSteps').replaceChildren(...CLIMB_STEPS.map(stepButton));
  $('climbSpeed').textContent = describeSpeed(climbRules(climb.step));
  $('climbShop').replaceChildren(...Object.keys(WORKSHOP).map(workshopButton));
}

export function stepButton(s, i) {
  const n = i + 1,
    b = el('button', 'climb-step'),
    locked = n > climb.open;
  b.type = 'button';
  b.disabled = locked;
  b.setAttribute('aria-pressed', n === climb.step);
  if (locked) b.title = 'Сначала пройди предыдущую ступень';
  // усложнения складываются: всё до выбранной ступени подсвечено
  b.classList.toggle('active', n <= climb.step);
  b.append(
    el('b', '', n),
    infoRow(icon(locked ? 'lock' : n <= climb.best ? 'star' : 'flag'), s.name, s.text),
  );
  b.onclick = () => {
    climb.step = n;
    saveClimb();
    renderClimb();
  };
  return b;
}

export function workshopButton(id) {
  const item = WORKSHOP[id],
    level = climb.levels[id] || 0,
    price = workshopPrice(id),
    b = el('button', 'workshop-item'),
    side = el('span', 'workshop-side');
  b.type = 'button';
  b.disabled = price === undefined || climb.shards < price;
  b.classList.toggle('full', price === undefined);
  side.append(el('span', 'price', price === undefined ? 'куплено' : price));
  if (price !== undefined) side.lastChild.append(icon('shard'));
  if (item.cost.length > 1) side.append(levelPips(level, item.cost.length));
  b.append(infoRow(pictureOf(item), item.name, item.text(Math.min(level + 1, item.cost.length))), side);
  b.onclick = () => {
    if (!buyWorkshop(id)) return;
    initAudio();
    clickSound(true);
    renderClimb();
  };
  return b;
}

export function initClimbScreen() {
  $('climbHead').prepend(icon('shard'));
  $('climbPlay').onclick = startGame;
  $('climbBack').onclick = openMenu;
}
