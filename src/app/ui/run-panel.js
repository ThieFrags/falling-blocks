/** забег сбоку от поля и итоги */
import { clamp } from '../../domain/common/utils';
import { FLOOR_CURSES, RELICS, RUN_FLOORS, TROPHIES, UPGRADES } from '../../domain/content/cards';
import { cat, game, run, settings } from '../../domain/state/state';
import { difficulty } from '../../domain/rules/difficulty';
import { cellsWhere } from '../../domain/engine/board';
import { goalProgress, goalRows } from '../../domain/mechanics/rooms';
import { $, el } from '../common/dom';
import { icon } from '../canvas/icons';
import { flashScreen } from '../effects/shows';
import { infoRow, pictureOf } from './components';
import { setText } from './hud';
import { keyName } from './key-names';
import { renderResult, showOverlay } from './overlay';

// Забег сбоку от поля: этаж, жизни, цель комнаты, ярость, рыба и сборка.
export function renderRunPanel() {
  document.body.classList.toggle('run', run.active);
  for (const id of ['runPanel', 'furyPanel', 'runBuild']) $(id).hidden = !run.active;
  $('streakPanel').hidden = run.active;
  if (!run.active) return;
  $('runFloor').textContent = 'Этаж ' + run.floor;
  $('runPanel').title = run.climb ? `Подъём, ступень ${run.step}` : 'Сложность: ' + difficulty().name;
  $('runShards').hidden = !run.climb;
  if (run.climb) $('runShards').replaceChildren(icon('shard'), String(run.shards));
  $('runLives').replaceChildren(...Array.from({ length: run.lives }, () => icon('heart')));
  $('runLives').setAttribute('aria-label', 'Жизней: ' + run.lives);
  $('runGoalBox').hidden = run.phase === 'boss';
  $('runCurse').textContent = run.curse ? FLOOR_CURSES[run.curse] : '';
  $('runBuildList').replaceChildren(...buildIcons());
  renderRunGoal();
}

// обновляется каждый кадр, поэтому трогает только то, что изменилось
export function renderRunGoal() {
  if (!run.active) return;
  const g = run.goal;
  if (g && run.phase !== 'boss') {
    const p = clamp(goalProgress(), 0, 1);
    setText('runGoalName', g.label);
    setText(
      'runGoalValue',
      run.type === 'survive'
        ? Math.ceil(g.left / 1000) + ' с'
        : run.type === 'dig'
          ? 'ещё ' + cellsWhere(c => c === 'junk').length
          : run.type === 'combo'
            ? `${g.done} / ${g.need}`
            : `${Math.max(0, goalRows())} / ${g.need}`,
    );
    $('runGoalBar').style.width = p * 100 + '%';
  }
  $('furyBar').style.width = run.fury + '%';
  $('furyPanel').classList.toggle('ready', run.fury >= 100 || run.furyLeft > 0);
  setText(
    'furyText',
    run.furyLeft > 0
      ? Math.ceil(run.furyLeft / 1000) + ' с'
      : run.fury >= 100
        ? keyName(settings.binds.fury[0] ?? '') + ': в бой!'
        : Math.round(run.fury) + '%',
  );
  setText('fishCount', cat.fish);
}

// всё, что собрано: реликвии и трофеи первыми
export function buildIcons() {
  const entries = [
    ...run.relics.map(id => [RELICS[id], 'relic', RELICS[id].text]),
    ...run.trophies.map(id => [TROPHIES[id], 'trophy', TROPHIES[id].text]),
    ...Object.entries(run.cards).map(([id, n]) => [UPGRADES[id], '', UPGRADES[id].text(n), n]),
  ];
  return entries.map(([item, cls, text, level]) => {
    const box = infoRow(pictureOf(item), item.name, text, 'build-item ' + cls);
    box.title = item.name + ': ' + text;
    if (level > 1) box.append(el('i', '', level));
    return box;
  });
}

export function showRunResult(won, record) {
  const minutes = Math.round((performance.now() - run.startedAt) / 60000);
  showOverlay(
    won ? 'Забег пройден!' : 'Забег окончен',
    run.climb ? 'В мастерскую' : 'Новый забег',
    !won,
    won,
  );
  renderResult(
    {
      ...(run.climb ? { Ступень: run.step, Осколков: '+' + run.shards } : { Сложность: difficulty().name }),
      Счёт: game.score.toLocaleString('ru'),
      Этаж: `${run.floor} из ${RUN_FLOORS}`,
      Линии: game.lines,
      Боссов: run.trophies.length,
      Минут: minutes,
    },
    record,
  );
  if (!won) flashScreen(0.85, 700);
}
