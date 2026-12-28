/** ступени и мастерская */
import { CLIMB_STEPS, WORKSHOP } from '../../domain/content/climb';
import { PACKS } from '../../domain/content/packs';
import { sound } from '../../domain/ports/ports';
import { climb, game, run } from '../../domain/state/state';
import { climbRules, workshopPrice } from '../../domain/rules/climb';
import { describeSpeed } from '../../domain/rules/difficulty';
import { leaveBoss } from '../../domain/mechanics/boss';
import { closeChoice } from '../../domain/mechanics/choice';
import { buyWorkshop, saveClimb } from '../../domain/mechanics/climb';
import { openMenu, startGame } from '../../domain/mechanics/match';
import { $, el } from '../common/dom';
import { speaker } from '../common/speaker';
import { icon } from '../canvas/icons';
import { clearShows } from '../effects/shows';
import { renderBossPanel } from './boss-panel';
import { infoRow, levelPips, pictureOf } from './components';
import { showScreen } from './overlay';
import { renderRunPanel } from './run-panel';
import { applyTheme } from './theme';

// Экран «Подъёма»: слева ступени, справа мастерская.
export function openClimbScreen() {
  clearShows();
  leaveBoss();
  run.active = false;
  game.state = 'idle';
  closeChoice();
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
    sound.unlock();
    speaker.play('pick');
    renderClimb();
  };
  return b;
}

export function initClimbScreen() {
  $('climbHead').prepend(icon('shard'));
  $('climbPlay').onclick = startGame;
  $('climbBack').onclick = openMenu;
}
