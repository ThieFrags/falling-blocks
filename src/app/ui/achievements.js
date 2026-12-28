/** окно достижений и всплывающая карточка */
import { ACHIEVEMENTS } from '../../domain/content/achievements';
import { RELICS, UPGRADES } from '../../domain/content/cards';
import { progress } from '../../domain/state/state';
import { $, el } from '../common/dom';
import { speaker } from '../common/speaker';
import { icon } from '../canvas/icons';
import { infoRow, pictureOf } from './components';

// Окно достижений и карточка, которая выезжает, когда одно из них получено.
export const cardOf = id => UPGRADES[id] || RELICS[id];

export function achievementRow([id, a]) {
  const done = progress.done[id],
    card = cardOf(a.opens),
    row = infoRow(done ? pictureOf(card) : icon('lock'), a.name, a.text, 'award-row' + (done ? ' done' : ''));
  const about = el(
    'span',
    'award-opens',
    `${done ? 'Открыта' : 'Откроет'} причмочка «${card.name}»: ${(card.max ? card.text(1) : card.text).replace(/^./, c => c.toLowerCase())}`,
  );
  row.lastChild.append(about);
  if (!done && a.need > 1 && a.scope === 'total')
    row.append(el('b', 'award-count', `${progress.count[id] || 0} / ${a.need}`));
  return row;
}

export function openAchievements() {
  $('awardList').replaceChildren(...Object.entries(ACHIEVEMENTS).map(achievementRow));
  $('awards').showModal();
  $('awards').scrollTop = 0;
}

export function renderAchievementButton() {
  $('awardsOpen').textContent =
    `Достижения ${Object.keys(progress.done).length} / ${Object.keys(ACHIEVEMENTS).length}`;
}

export function announceAchievement(a) {
  const card = cardOf(a.opens),
    box = infoRow(
      pictureOf(card),
      'Достижение: ' + a.name,
      `Открыта причмочка «${card.name}»`,
      'panel award-toast',
    );
  $('awardToasts').append(box);
  box.animate(
    [
      { transform: 'translateX(120%)' },
      { transform: 'none', offset: 0.06 },
      { transform: 'none', offset: 0.94 },
      { transform: 'translateX(120%)' },
    ],
    { duration: 6000, easing: 'ease-out' },
  ).onfinish = () => box.remove();
  speaker.play('win');
  renderAchievementButton();
}

export function initAchievements() {
  renderAchievementButton();
  $('awardsOpen').onclick = openAchievements;
  $('awardsClose').onclick = () => $('awards').close();
  $('awards').addEventListener('close', () => document.activeElement.blur());
}
